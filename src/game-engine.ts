/**
 * Pure game logic for ideal-worldcup tournament.
 * No side effects — computes new state from inputs.
 */

import type {
  CurrentMatch,
  BracketMatch,
  RoomState,
  WorldCupItem,
  RoomSettings,
  WorldCupPreset,
} from './types';
import {
  determineWinner,
  getMatchesInRound,
  getNextRound,
  prepareItems,
} from './utils';

/**
 * Check if match should advance (all voted or timer expired)
 */
export function shouldAdvanceMatch(
  match: CurrentMatch | null,
  playerCount: number
): boolean {
  if (!match || match.winner) return false;
  const voteCount = match.votes?.length || 0;
  const allVoted = voteCount >= playerCount;
  const timerExpired = match.deadline ? Date.now() >= match.deadline : false;
  return allVoted || timerExpired;
}

/**
 * Get ms until deadline (for timer setup), or null if no deadline
 */
export function getDeadlineDelay(match: CurrentMatch | null): number | null {
  if (!match?.deadline) return null;
  const delay = match.deadline - Date.now();
  return delay > 0 ? delay + 500 : null;
}

/**
 * Compute match result from votes
 */
export function computeMatchResult(match: CurrentMatch): {
  winner: 'A' | 'B';
  votesA: number;
  votesB: number;
  bracketMatch: BracketMatch;
} {
  const votes = match.votes || [];
  let votesA = 0;
  let votesB = 0;
  votes.forEach((v) => {
    if (v.choice === 'A') votesA++;
    else votesB++;
  });

  const winner = determineWinner(votesA, votesB);

  return {
    winner,
    votesA,
    votesB,
    bracketMatch: {
      round: match.round,
      matchIndex: match.matchIndex,
      itemA: match.itemA,
      itemB: match.itemB,
      winner,
      votesA,
      votesB,
    },
  };
}

/**
 * Compute next game state after a match concludes
 */
export function computeNextState(
  state: RoomState,
  bracketMatch: BracketMatch
): RoomState {
  const match = state.currentMatch!;
  const newBracket = [...state.bracket, bracketMatch];

  const totalMatchesInRound = getMatchesInRound(match.round);
  const nextMatchIndex = match.matchIndex + 1;

  if (nextMatchIndex >= totalMatchesInRound) {
    // Round complete
    const nextRound = getNextRound(match.round);

    if (!nextRound) {
      // Game finished
      return {
        ...state,
        status: 'finished',
        currentMatch: null,
        bracket: newBracket,
      };
    }

    // Collect winners for next round
    const roundWinners = newBracket
      .filter((b) => b.round === match.round)
      .sort((a, b) => a.matchIndex - b.matchIndex)
      .map((b) => (b.winner === 'A' ? b.itemA : b.itemB));

    return {
      ...state,
      currentMatch: {
        round: nextRound,
        matchIndex: 0,
        itemA: roundWinners[0],
        itemB: roundWinners[1],
        votes: [],
        deadline: state.settings.timeLimit
          ? Date.now() + state.settings.timeLimit * 1000
          : null,
      },
      bracket: newBracket,
    };
  }

  // Next match in same round
  let roundItems: WorldCupItem[];
  if (match.round === state.settings.rounds) {
    roundItems = state.shuffledItems;
  } else {
    const prevRound = match.round * 2;
    roundItems = newBracket
      .filter((b) => b.round === prevRound)
      .sort((a, b) => a.matchIndex - b.matchIndex)
      .map((b) => (b.winner === 'A' ? b.itemA : b.itemB));
  }

  const itemAIndex = nextMatchIndex * 2;
  const itemBIndex = nextMatchIndex * 2 + 1;

  if (itemAIndex < roundItems.length && itemBIndex < roundItems.length) {
    return {
      ...state,
      currentMatch: {
        round: match.round,
        matchIndex: nextMatchIndex,
        itemA: roundItems[itemAIndex],
        itemB: roundItems[itemBIndex],
        votes: [],
        deadline: state.settings.timeLimit
          ? Date.now() + state.settings.timeLimit * 1000
          : null,
      },
      bracket: newBracket,
    };
  }

  return { ...state, bracket: newBracket };
}

/**
 * Create the first match for a game start
 */
export function createFirstMatch(
  preset: WorldCupPreset,
  settings: RoomSettings
): { match: CurrentMatch; items: WorldCupItem[] } {
  const items = prepareItems(preset.items, settings.rounds);
  return {
    items,
    match: {
      round: settings.rounds,
      matchIndex: 0,
      itemA: items[0],
      itemB: items[1],
      votes: [],
      deadline: settings.timeLimit
        ? Date.now() + settings.timeLimit * 1000
        : null,
    },
  };
}

/**
 * Add a vote to room state. Returns null if already voted.
 */
export function addVoteToState(
  state: RoomState,
  odingId: string,
  choice: 'A' | 'B'
): RoomState | null {
  if (!state.currentMatch) return null;
  const votes = state.currentMatch.votes || [];
  if (votes.some((v) => v.odingId === odingId)) return null;

  return {
    ...state,
    currentMatch: {
      ...state.currentMatch,
      votes: [...votes, { odingId, choice }],
    },
  };
}
