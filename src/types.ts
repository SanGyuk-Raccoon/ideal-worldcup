// Ideal World Cup Types

export interface WorldCupItem {
  id: string;
  name: string;
  imageUrl?: string;
  emoji?: string;
}

// Built-in preset items require imageUrl (compile error if missing)
export interface BuiltInWorldCupItem {
  id: string;
  name: string;
  imageUrl: string; // Required for built-in presets
}

// Built-in preset type with required images
export interface BuiltInWorldCupPreset {
  id: string;
  title: string;
  description: string;
  items: BuiltInWorldCupItem[];
  icon: string;
  theme?: PresetTheme;
}

export interface PresetTheme {
  // Gradient colors for primary buttons and accents
  gradient: {
    from: string;  // e.g., 'yellow-500'
    via?: string;  // e.g., 'orange-500'
    to: string;    // e.g., 'red-500'
  };
  // Accent color for secondary elements
  accent: string;  // e.g., 'orange'
  // Background glow colors
  glow?: {
    primary: string;   // e.g., 'yellow-500/30'
    secondary?: string; // e.g., 'orange-500/20'
  };
}

export interface WorldCupPreset {
  id: string;
  title: string;
  description: string;
  items: WorldCupItem[];
  icon: string;
  // Theme customization
  theme?: PresetTheme;
}

export interface RoomSettings {
  rounds: 8 | 16 | 32;
  timeLimit: number | null; // seconds, null = no limit
  maxPlayers: 10 | 20 | 30 | 40 | 50;
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  joinedAt: number;
}

export interface Vote {
  odingId: string;
  choice: 'A' | 'B';
}

export interface CurrentMatch {
  round: number; // 16, 8, 4, 2 (final)
  matchIndex: number;
  itemA: WorldCupItem;
  itemB: WorldCupItem;
  votes: Vote[];
  deadline: number | null; // timestamp
  winner?: 'A' | 'B';
}

export interface BracketMatch {
  round: number;
  matchIndex: number;
  itemA: WorldCupItem;
  itemB: WorldCupItem;
  winner: 'A' | 'B';
  votesA: number;
  votesB: number;
}

export interface PlayerStats {
  odingId: string;
  name: string;
  majorityCount: number; // times in majority
  minorityCount: number; // times in minority
  predictedWinner: boolean; // picked final winner from round 1
  selections: { matchIndex: number; choice: 'A' | 'B' }[];
}

export interface RoomState {
  code: string;
  hostId: string;
  preset: WorldCupPreset;
  settings: RoomSettings;
  players: Record<string, Player>;
  status: 'waiting' | 'playing' | 'finished';
  currentMatch: CurrentMatch | null;
  bracket: BracketMatch[];
  shuffledItems: WorldCupItem[]; // shuffled at game start
  createdAt: number;
  expiresAt: number;
}

// Stats calculation result
export interface GameStats {
  mvp: PlayerStats | null; // picked winner from start
  prophet: PlayerStats | null; // most times in majority
  unique: PlayerStats | null; // most times in minority
  soulmates: [PlayerStats, PlayerStats] | null; // highest match rate
  closestMatch: BracketMatch | null; // smallest vote difference
  eliminated: WorldCupItem | null; // 0 votes in round 1
  darkHorse: WorldCupItem | null; // low votes early, made it far
}

// Ably Presence data
export interface PresenceData {
  name: string;
  isHost: boolean;
  joinedAt: number;
}

// Ably Message Types
export type AblyMessageType =
  | 'state'
  | 'state_request'
  | 'vote'
  | 'vote_ack'
  | 'match_result'
  | 'game_start'
  | 'settings_update'
  | 'preset_update'
  | 'game_reset'
  | 'room_deleted';

export interface BaseAblyMessage {
  type: AblyMessageType;
  senderId: string;
  timestamp: number;
}

export interface StateMessage extends BaseAblyMessage {
  type: 'state';
  state: RoomState;
}

export interface StateRequestMessage extends BaseAblyMessage {
  type: 'state_request';
}

export interface VoteMessage extends BaseAblyMessage {
  type: 'vote';
  choice: 'A' | 'B';
}

export interface VoteAckMessage extends BaseAblyMessage {
  type: 'vote_ack';
  votes: Vote[];
}

export interface MatchResultMessage extends BaseAblyMessage {
  type: 'match_result';
  match: CurrentMatch;
  winner: 'A' | 'B';
}

export interface GameStartMessage extends BaseAblyMessage {
  type: 'game_start';
  state: RoomState;
}

export interface SettingsUpdateMessage extends BaseAblyMessage {
  type: 'settings_update';
  settings: RoomSettings;
}

export interface PresetUpdateMessage extends BaseAblyMessage {
  type: 'preset_update';
  preset: WorldCupPreset;
}

export interface GameResetMessage extends BaseAblyMessage {
  type: 'game_reset';
  state: RoomState;
}

export interface RoomDeletedMessage extends BaseAblyMessage {
  type: 'room_deleted';
}

export type AblyMessage =
  | StateMessage
  | StateRequestMessage
  | VoteMessage
  | VoteAckMessage
  | MatchResultMessage
  | GameStartMessage
  | SettingsUpdateMessage
  | PresetUpdateMessage
  | GameResetMessage
  | RoomDeletedMessage;
