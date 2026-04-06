/**
 * Room manager for multiplayer ideal-worldcup
 * Uses Ably for real-time synchronization
 *
 * Architecture: Host-as-Source-of-Truth
 * - Host maintains RoomState in memory
 * - Players receive state via Pub/Sub messages
 * - Presence API tracks player connections
 */

import Ably from 'ably';
import { getAblyClient, closeAblyClient, isAblyConfigured } from '@/lib/ably';
import type {
  WorldCupPreset,
  RoomSettings,
  RoomState,
  CurrentMatch,
  Vote,
  Player,
  PresenceData,
  AblyMessage,
  StateMessage,
  VoteMessage,
  MatchResultMessage,
} from './types';
import {
  generateRoomCode,
  generateParticipantId,
} from './utils';
import {
  shouldAdvanceMatch,
  getDeadlineDelay,
  computeMatchResult,
  computeNextState,
  createFirstMatch,
  addVoteToState,
} from './game-engine';
import {
  joinRegistry,
  leaveRegistry,
  cleanupRegistry,
} from './registry';
export { getAvailableCapacity } from './registry';

// Re-export types
export type { RoomState, CurrentMatch };

export type RoomErrorType =
  | 'CONNECTION_FAILED'
  | 'CONNECTION_TIMEOUT'
  | 'JOIN_TIMEOUT'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'ROOM_EXPIRED'
  | 'NAME_TAKEN'
  | 'GAME_STARTED'
  | 'SERVER_ERROR'
  | 'UNKNOWN';

export class RoomError extends Error {
  constructor(
    public type: RoomErrorType,
    message: string
  ) {
    super(message);
    this.name = 'RoomError';
  }
}

// Constants
const MAX_PLAYERS_FALLBACK = 100; // Fallback limit per room
const ROOM_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours
const CHANNEL_PREFIX = 'ideal-worldcup';
const STATE_REQUEST_TIMEOUT = 5000;

// Module state
let ablyClient: Ably.Realtime | null = null;
let channel: Ably.RealtimeChannel | null = null;
let currentRoomCode: string | null = null;
let currentOdingId: string | null = null;
let isHost = false;
let roomState: RoomState | null = null;
let advanceTimer: ReturnType<typeof setTimeout> | null = null;
let createRoomPromise: Promise<{ room: RoomState; odingId: string }> | null = null;
let joinRoomPromise: Promise<{ room: RoomState; odingId: string }> | null = null;

// Callback sets
const roomCallbacks = new Set<(room: RoomState | null) => void>();
const errorCallbacks = new Set<(error: string) => void>();
const deleteCallbacks = new Set<() => void>();
const matchResultCallbacks = new Set<(match: CurrentMatch, winner: 'A' | 'B') => void>();

function notifyRoomCallbacks(state: RoomState | null) {
  roomCallbacks.forEach((cb) => cb(state));
}

function notifyErrorCallbacks(error: string) {
  errorCallbacks.forEach((cb) => cb(error));
}

function notifyDeleteCallbacks() {
  deleteCallbacks.forEach((cb) => cb());
}

function notifyMatchResultCallbacks(match: CurrentMatch, winner: 'A' | 'B') {
  matchResultCallbacks.forEach((cb) => cb(match, winner));
}

// Helper to publish messages
function publishMessage(message: Omit<AblyMessage, 'timestamp'>) {
  if (!channel) return;
  try {
    channel.publish('message', {
      ...message,
      timestamp: Date.now(),
    });
  } catch {
    // Ignore errors when connection is closed
  }
}

// Helper to broadcast state (host only)
function broadcastState() {
  if (!isHost || !roomState || !currentOdingId) return;

  const stateMessage: Omit<StateMessage, 'timestamp'> = {
    type: 'state',
    senderId: currentOdingId,
    state: roomState,
  };
  publishMessage(stateMessage);
  notifyRoomCallbacks(roomState);
}

// Handle incoming messages
function handleMessage(message: Ably.Message) {
  const data = message.data as AblyMessage;
  if (!data || !data.type) return;

  switch (data.type) {
    case 'state':
      // Non-host receives state updates
      if (!isHost) {
        roomState = (data as StateMessage).state;
        notifyRoomCallbacks(roomState);
      }
      break;

    case 'state_request':
      // Host responds to state requests
      if (isHost && roomState) {
        broadcastState();
      }
      break;

    case 'vote':
      // Host receives votes
      if (isHost && roomState && roomState.currentMatch) {
        const voteData = data as VoteMessage;
        const votes = roomState.currentMatch.votes || [];

        // Check if already voted
        if (votes.some((v) => v.odingId === voteData.senderId)) return;

        // Add vote
        const newVote: Vote = {
          odingId: voteData.senderId,
          choice: voteData.choice,
        };
        roomState.currentMatch.votes = [...votes, newVote];

        broadcastState();
        checkAndAdvanceMatch();
      }
      break;

    case 'match_result':
      const resultData = data as MatchResultMessage;
      notifyMatchResultCallbacks(resultData.match, resultData.winner);
      break;

    case 'room_deleted':
      // Notify room subscribers that room is gone (before cleanup clears callbacks)
      notifyRoomCallbacks(null);
      notifyDeleteCallbacks();
      cleanup();
      break;

    case 'game_start':
    case 'game_reset':
    case 'settings_update':
    case 'preset_update':
      // These are handled via state broadcast
      break;
  }
}

// Handle presence events
function handlePresenceEnter(member: Ably.PresenceMessage) {
  if (!isHost || !roomState) return;

  const presenceData = member.data as PresenceData;

  // Don't add if already exists
  if (roomState.players[member.clientId!]) return;

  // Don't add if room is at capacity
  const currentPlayerCount = Object.keys(roomState.players).length;
  if (currentPlayerCount >= roomState.settings.maxPlayers) return;

  const player: Player = {
    id: member.clientId!,
    name: presenceData.name,
    isHost: presenceData.isHost,
    joinedAt: presenceData.joinedAt,
  };

  // Create new state object for React state update detection
  roomState = {
    ...roomState,
    players: {
      ...roomState.players,
      [member.clientId!]: player,
    },
  };
  broadcastState();
}

function handlePresenceLeave(member: Ably.PresenceMessage) {
  if (!roomState) return;

  const presenceData = member.data as PresenceData;

  // If host left, delete room
  if (presenceData.isHost) {
    publishMessage({
      type: 'room_deleted',
      senderId: member.clientId!,
    });
    // Notify room subscribers that room is gone (before cleanup clears callbacks)
    notifyRoomCallbacks(null);
    notifyDeleteCallbacks();
    cleanup();
    return;
  }

  // Remove player from state
  if (isHost) {
    const { [member.clientId!]: removed, ...remainingPlayers } = roomState.players;
    // Create new state object for React state update detection
    roomState = {
      ...roomState,
      players: remainingPlayers,
    };
    broadcastState();
  }
}

// Check if match should advance (host only)
function checkAndAdvanceMatch() {
  if (!isHost || !roomState || roomState.status !== 'playing') return;

  const playerCount = Object.keys(roomState.players).length;
  if (shouldAdvanceMatch(roomState.currentMatch, playerCount)) {
    if (advanceTimer) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
    advanceMatch();
  } else {
    const delay = getDeadlineDelay(roomState.currentMatch);
    if (delay && !advanceTimer) {
      advanceTimer = setTimeout(() => {
        advanceTimer = null;
        if (roomState?.status === 'playing' && roomState.currentMatch && !roomState.currentMatch.winner) {
          advanceMatch();
        }
      }, delay);
    }
  }
}

// Advance to next match (host only)
function advanceMatch() {
  if (!isHost || !roomState || !roomState.currentMatch) return;

  const { winner, bracketMatch } = computeMatchResult(roomState.currentMatch);

  // Notify clients about match result
  publishMessage({
    type: 'match_result',
    senderId: currentOdingId!,
    match: { ...roomState.currentMatch, winner },
    winner,
  } as Omit<MatchResultMessage, 'timestamp'>);

  // Update state after delay for animation
  setTimeout(() => {
    if (!roomState) return;
    roomState = computeNextState(roomState, bracketMatch);
    broadcastState();
    checkAndAdvanceMatch();
  }, 2000);
}

/**
 * Create a new room
 */
export async function createRoom(
  hostName: string,
  preset: WorldCupPreset,
  settings: RoomSettings
): Promise<{ room: RoomState; odingId: string }> {
  // Prevent duplicate room creation (React StrictMode)
  if (createRoomPromise) {
    return createRoomPromise;
  }

  const doCreateRoom = async (): Promise<{ room: RoomState; odingId: string }> => {
    const code = generateRoomCode();
    const odingId = generateParticipantId();
    const now = Date.now();

    try {
      // Initialize Ably client
      ablyClient = getAblyClient(odingId);

      // Wait for connection
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Connection timeout')), 10000);

        if (ablyClient!.connection.state === 'connected') {
          clearTimeout(timeout);
          resolve();
        } else {
          ablyClient!.connection.once('connected', () => {
            clearTimeout(timeout);
            resolve();
          });
          ablyClient!.connection.once('failed', () => {
            clearTimeout(timeout);
            reject(new Error('Connection failed'));
          });
        }
      });

      // Get channel
      channel = ablyClient.channels.get(`${CHANNEL_PREFIX}-${code}`);

      // Subscribe to messages
      await channel.subscribe('message', handleMessage);

      // Subscribe to presence
      channel.presence.subscribe('enter', handlePresenceEnter);
      channel.presence.subscribe('leave', handlePresenceLeave);

      // Enter presence as host
      const presenceData: PresenceData = {
        name: hostName,
        isHost: true,
        joinedAt: now,
      };
      await channel.presence.enter(presenceData);

      // Create initial room state
      const player: Player = {
        id: odingId,
        name: hostName,
        isHost: true,
        joinedAt: now,
      };

      roomState = {
        code,
        hostId: odingId,
        preset,
        settings,
        players: { [odingId]: player },
        status: 'waiting',
        currentMatch: null,
        bracket: [],
        shuffledItems: preset.items,
        createdAt: now,
        expiresAt: now + ROOM_EXPIRY_MS,
      };

      currentRoomCode = code;
      currentOdingId = odingId;
      isHost = true;

      // Join registry to track room capacity
      await joinRegistry(ablyClient, code, settings.maxPlayers);

      return { room: roomState, odingId };
    } catch (error) {
      console.error('[Ably] createRoom error:', error);
      createRoomPromise = null;
      cleanup();
      throw new RoomError(
        'CONNECTION_FAILED',
        'Failed to create room. Please try again.'
      );
    }
  };

  createRoomPromise = doCreateRoom();
  return createRoomPromise;
}

/**
 * Join an existing room
 */
export async function joinRoom(
  roomCode: string,
  playerName: string
): Promise<{ room: RoomState; odingId: string }> {
  // Prevent duplicate join calls (React StrictMode)
  if (joinRoomPromise) {
    return joinRoomPromise;
  }

  const doJoinRoom = async (): Promise<{ room: RoomState; odingId: string }> => {
    const code = roomCode.toUpperCase();
    const odingId = generateParticipantId();
    const now = Date.now();

    try {
      // Initialize Ably client
      ablyClient = getAblyClient(odingId);

      // Wait for connection
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Connection timeout')), 10000);

        if (ablyClient!.connection.state === 'connected') {
          clearTimeout(timeout);
          resolve();
        } else {
          ablyClient!.connection.once('connected', () => {
            clearTimeout(timeout);
            resolve();
          });
          ablyClient!.connection.once('failed', () => {
            clearTimeout(timeout);
            reject(new Error('Connection failed'));
          });
        }
      });

      // Get channel
      channel = ablyClient.channels.get(`${CHANNEL_PREFIX}-${code}`);

      // Check if room exists by checking presence
      await channel.attach();
      const members = await channel.presence.get();

      if (members.length === 0) {
        throw new RoomError('ROOM_NOT_FOUND', 'Room not found');
      }

      // Check for host
      const host = members.find((m) => (m.data as PresenceData).isHost);
      if (!host) {
        throw new RoomError('ROOM_NOT_FOUND', 'Room not found (no host)');
      }

      // Check room capacity (fallback check, proper check after receiving state)
      if (members.length >= MAX_PLAYERS_FALLBACK) {
        throw new RoomError('ROOM_FULL', 'Room is full');
      }

      // Check name taken
      const nameTaken = members.some((m) => (m.data as PresenceData).name === playerName);
      if (nameTaken) {
        throw new RoomError('NAME_TAKEN', 'Name is already taken');
      }

      // Subscribe to messages
      await channel.subscribe('message', handleMessage);

      // Subscribe to presence
      channel.presence.subscribe('enter', handlePresenceEnter);
      channel.presence.subscribe('leave', handlePresenceLeave);

      // Enter presence as player
      const presenceData: PresenceData = {
        name: playerName,
        isHost: false,
        joinedAt: now,
      };
      await channel.presence.enter(presenceData);

      currentRoomCode = code;
      currentOdingId = odingId;
      isHost = false;

      // Request current state from host
      publishMessage({
        type: 'state_request',
        senderId: odingId,
      });

      // Wait for state
      const state = await new Promise<RoomState>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new RoomError('JOIN_TIMEOUT', 'Failed to get room state'));
        }, STATE_REQUEST_TIMEOUT);

        const unsubscribe = subscribeToRoom((room) => {
          if (room) {
            clearTimeout(timeout);
            unsubscribe();
            resolve(room);
          }
        });
      });

      // Check if game already started
      if (state.status !== 'waiting') {
        throw new RoomError('GAME_STARTED', 'Game has already started');
      }

      // Check if over room capacity (using maxPlayers from settings)
      const playerCount = Object.keys(state.players).length;
      if (playerCount > state.settings.maxPlayers) {
        await channel.presence.leave();
        throw new RoomError('ROOM_FULL', 'Room is full');
      }

      return { room: state, odingId };
    } catch (error) {
      joinRoomPromise = null;
      if (error instanceof RoomError) throw error;
      cleanup();
      throw new RoomError(
        'CONNECTION_FAILED',
        'Failed to join room. Please try again.'
      );
    }
  };

  joinRoomPromise = doJoinRoom();
  return joinRoomPromise;
}

/**
 * Subscribe to room updates
 */
export function subscribeToRoom(
  callback: (room: RoomState | null) => void
): () => void {
  roomCallbacks.add(callback);

  // Immediately call with current state if available
  if (roomState) {
    callback(roomState);
  }

  return () => {
    roomCallbacks.delete(callback);
  };
}

/**
 * Subscribe to errors
 */
export function subscribeToErrors(
  callback: (error: string) => void
): () => void {
  errorCallbacks.add(callback);
  return () => {
    errorCallbacks.delete(callback);
  };
}

/**
 * Subscribe to room deletion
 */
export function subscribeToDelete(callback: () => void): () => void {
  deleteCallbacks.add(callback);
  return () => {
    deleteCallbacks.delete(callback);
  };
}

/**
 * Subscribe to match results
 */
export function subscribeToMatchResult(
  callback: (match: CurrentMatch, winner: 'A' | 'B') => void
): () => void {
  matchResultCallbacks.add(callback);
  return () => {
    matchResultCallbacks.delete(callback);
  };
}

/**
 * Start the game (host only)
 */
export async function startGame(hostId: string): Promise<void> {
  if (!isHost || !roomState || roomState.hostId !== hostId) return;

  const { match, items } = createFirstMatch(roomState.preset, roomState.settings);

  roomState = {
    ...roomState,
    currentMatch: match,
    status: 'playing',
    bracket: [],
    shuffledItems: items,
  };

  broadcastState();
  checkAndAdvanceMatch();
}

/**
 * Vote on current match
 */
export async function vote(odingId: string, choice: 'A' | 'B'): Promise<void> {
  if (!channel || !currentOdingId) return;

  // If host, handle locally
  if (isHost && roomState) {
    const newState = addVoteToState(roomState, odingId, choice);
    if (!newState) return;
    roomState = newState;
    broadcastState();
    checkAndAdvanceMatch();
    return;
  }

  // Non-host: send vote message
  publishMessage({
    type: 'vote',
    senderId: odingId,
    choice,
  } as Omit<VoteMessage, 'timestamp'>);
}

/**
 * Reset game (host only)
 */
export async function resetGame(hostId: string): Promise<void> {
  if (!isHost || !roomState || roomState.hostId !== hostId) return;

  roomState = {
    ...roomState,
    status: 'waiting',
    currentMatch: null,
    bracket: [],
  };

  broadcastState();
}

/**
 * Update settings (host only)
 */
export async function updateSettings(hostId: string, settings: RoomSettings): Promise<void> {
  if (!isHost || !roomState || roomState.hostId !== hostId) return;

  roomState = {
    ...roomState,
    settings,
  };

  broadcastState();
}

/**
 * Update preset (host only)
 */
export async function updatePreset(hostId: string, preset: WorldCupPreset): Promise<void> {
  if (!isHost || !roomState || roomState.hostId !== hostId) return;

  roomState = {
    ...roomState,
    preset,
    shuffledItems: preset.items,
  };

  broadcastState();
}

/**
 * Leave room
 */
export async function leaveRoom(odingId: string): Promise<void> {
  if (channel) {
    try {
      await channel.presence.leave();
    } catch {
      // Ignore errors on leave
    }
  }

  cleanup();
}

/**
 * Delete room (host only)
 */
export async function deleteRoom(hostId: string): Promise<void> {
  if (!isHost || !roomState || roomState.hostId !== hostId) return;

  // Publish room_deleted message
  publishMessage({
    type: 'room_deleted',
    senderId: hostId,
  });

  // Give time for the message to be delivered before cleanup
  await new Promise(resolve => setTimeout(resolve, 300));

  // Notify local callbacks before cleanup
  notifyRoomCallbacks(null);
  notifyDeleteCallbacks();
  cleanup();
}

/**
 * Disconnect from current room
 */
export async function disconnectRoom(): Promise<void> {
  if (channel) {
    if (isHost) {
      publishMessage({
        type: 'room_deleted',
        senderId: currentOdingId!,
      });
      // Give time for the message to be delivered
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    channel.presence.leave().catch(() => {});
  }
  // Notify local callbacks before cleanup
  notifyRoomCallbacks(null);
  notifyDeleteCallbacks();
  cleanup();
}

function cleanup() {
  if (advanceTimer) {
    clearTimeout(advanceTimer);
    advanceTimer = null;
  }

  // Leave registry if host
  if (isHost) {
    cleanupRegistry();
  }

  if (channel) {
    channel.unsubscribe();
    channel.presence.unsubscribe();
    channel.detach().catch(() => {});
    channel = null;
  }

  closeAblyClient();
  ablyClient = null;

  currentRoomCode = null;
  currentOdingId = null;
  isHost = false;
  roomState = null;
  createRoomPromise = null;
  joinRoomPromise = null;

  roomCallbacks.clear();
  errorCallbacks.clear();
  deleteCallbacks.clear();
  matchResultCallbacks.clear();
}

/**
 * Check if Ably is configured
 */
export function isMultiplayerConfigured(): boolean {
  return isAblyConfigured();
}

/**
 * Check if Ably is reachable
 */
export async function checkServerHealth(): Promise<boolean> {
  if (!isAblyConfigured()) return false;

  try {
    const testClient = new Ably.Realtime({
      key: process.env.NEXT_PUBLIC_ABLY_API_KEY,
      clientId: 'health-check',
    });

    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        testClient.close();
        resolve(false);
      }, 5000);

      testClient.connection.once('connected', () => {
        clearTimeout(timeout);
        testClient.close();
        resolve(true);
      });

      testClient.connection.once('failed', () => {
        clearTimeout(timeout);
        testClient.close();
        resolve(false);
      });
    });
  } catch {
    return false;
  }
}
