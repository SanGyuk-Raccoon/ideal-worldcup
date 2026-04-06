import type {
  WorldCupItem,
  BracketMatch,
  PlayerStats,
  GameStats,
  RoomState,
  PresetTheme,
} from './types';

/**
 * Default theme used when preset doesn't have a custom theme
 */
export const defaultTheme: PresetTheme = {
  gradient: {
    from: 'yellow-500',
    via: 'orange-500',
    to: 'red-500',
  },
  accent: 'yellow',
  glow: {
    primary: 'orange-500/30',
    secondary: 'yellow-500/20',
  },
};

/**
 * Get theme from preset or return default
 */
export function getPresetTheme(theme?: PresetTheme): PresetTheme {
  return theme || defaultTheme;
}

/**
 * Generate gradient class string from theme
 */
export function getGradientClass(theme: PresetTheme): string {
  const { from, via, to } = theme.gradient;
  if (via) {
    return `from-${from} via-${via} to-${to}`;
  }
  return `from-${from} to-${to}`;
}

/**
 * Shuffle array using Fisher-Yates algorithm
 */
export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Get matches count for a specific round
 */
export function getMatchesInRound(round: number): number {
  return round / 2;
}

/**
 * Get next round number
 */
export function getNextRound(currentRound: number): number | null {
  if (currentRound <= 2) return null; // Final was played
  return currentRound / 2;
}

/**
 * Calculate game statistics (Simplified version)
 */
export function calculateStats(room: RoomState): GameStats {
  const { bracket } = room;
  
  // Find closest match (smallest difference)
  let closestMatch: BracketMatch | null = null;
  let smallestDiff = Infinity;

  bracket.forEach(match => {
    const diff = Math.abs(match.votesA - match.votesB);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      closestMatch = match;
    }
  });

  // Find eliminated in round 1 with 0 votes
  const firstRoundMatches = bracket.filter(m => m.round === room.settings.rounds);
  const eliminated = firstRoundMatches.find(m => m.votesA === 0 || m.votesB === 0);
  const eliminatedItem = eliminated
    ? (eliminated.votesA === 0 ? eliminated.itemA : eliminated.itemB)
    : null;

  return {
    mvp: null,
    prophet: null,
    unique: null,
    soulmates: null,
    closestMatch,
    eliminated: eliminatedItem,
    darkHorse: null,
  };
}

/**
 * Format time remaining
 */
export function formatTimeRemaining(deadline: number): string {
  const remaining = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
  return `${remaining}`;
}

/**
 * Generate a random room code
 */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return code;
}

/**
 * Generate a unique participant ID
 */
export function generateParticipantId(): string {
  return `p_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Get round name in Korean
 */
export function getRoundName(round: number): string {
  if (round === 2) return '결승';
  if (round === 4) return '4강';
  if (round === 8) return '8강';
  if (round === 16) return '16강';
  if (round === 32) return '32강';
  return `${round}강`;
}

/**
 * Prepare items for tournament based on rounds
 */
export function prepareItems(items: WorldCupItem[], rounds: 8 | 16 | 32): WorldCupItem[] {
  const shuffled = shuffleArray(items);
  return shuffled.slice(0, rounds);
}

/**
 * Determine winner based on votes (tie = random)
 */
export function determineWinner(votesA: number, votesB: number): 'A' | 'B' {
  if (votesA > votesB) return 'A';
  if (votesB > votesA) return 'B';
  // Tie: random selection
  return Math.random() > 0.5 ? 'A' : 'B';
}
