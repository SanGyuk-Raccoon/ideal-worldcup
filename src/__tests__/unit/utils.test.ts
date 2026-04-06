import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  determineWinner,
  shuffleArray,
  generateRoomCode,
  generateParticipantId,
  getTotalMatches,
  getMatchesInRound,
  getNextRound,
  getRoundName,
  prepareItems,
  getPresetTheme,
  getGradientClass,
  getGlowClass,
  defaultTheme,
  formatTimeRemaining,
  calculateStats,
} from '../../utils';
import type { WorldCupItem, PresetTheme, RoomState, BracketMatch } from '../../types';

describe('determineWinner', () => {
  describe('clear winner cases', () => {
    it('returns A when votesA > votesB', () => {
      expect(determineWinner(5, 3)).toBe('A');
      expect(determineWinner(10, 0)).toBe('A');
      expect(determineWinner(1, 0)).toBe('A');
    });

    it('returns B when votesB > votesA', () => {
      expect(determineWinner(3, 5)).toBe('B');
      expect(determineWinner(0, 10)).toBe('B');
      expect(determineWinner(0, 1)).toBe('B');
    });
  });

  describe('tie cases (random selection)', () => {
    beforeEach(() => {
      vi.spyOn(Math, 'random');
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('returns A when random > 0.5 in tie', () => {
      vi.mocked(Math.random).mockReturnValue(0.6);
      expect(determineWinner(3, 3)).toBe('A');
    });

    it('returns B when random <= 0.5 in tie', () => {
      vi.mocked(Math.random).mockReturnValue(0.5);
      expect(determineWinner(3, 3)).toBe('B');

      vi.mocked(Math.random).mockReturnValue(0.3);
      expect(determineWinner(3, 3)).toBe('B');
    });

    it('returns A when random > 0.5 in 0-0 tie', () => {
      vi.mocked(Math.random).mockReturnValue(0.9);
      expect(determineWinner(0, 0)).toBe('A');
    });

    it('returns B when random <= 0.5 in 0-0 tie', () => {
      vi.mocked(Math.random).mockReturnValue(0.1);
      expect(determineWinner(0, 0)).toBe('B');
    });
  });

  describe('random distribution in ties', () => {
    it('produces roughly 50/50 distribution over many runs', () => {
      const results = { A: 0, B: 0 };
      const iterations = 1000;

      for (let i = 0; i < iterations; i++) {
        const winner = determineWinner(5, 5);
        results[winner]++;
      }

      // Allow 10% tolerance (400-600 range for each)
      const tolerance = iterations * 0.1;
      const expected = iterations / 2;

      expect(results.A).toBeGreaterThan(expected - tolerance);
      expect(results.A).toBeLessThan(expected + tolerance);
      expect(results.B).toBeGreaterThan(expected - tolerance);
      expect(results.B).toBeLessThan(expected + tolerance);
    });
  });
});

describe('shuffleArray', () => {
  it('returns array of same length', () => {
    const input = [1, 2, 3, 4, 5];
    const result = shuffleArray(input);
    expect(result.length).toBe(input.length);
  });

  it('contains all original elements', () => {
    const input = [1, 2, 3, 4, 5];
    const result = shuffleArray(input);
    expect(result.sort()).toEqual(input.sort());
  });

  it('does not mutate original array', () => {
    const input = [1, 2, 3, 4, 5];
    const original = [...input];
    shuffleArray(input);
    expect(input).toEqual(original);
  });

  it('returns empty array for empty input', () => {
    expect(shuffleArray([])).toEqual([]);
  });

  it('returns same element for single item array', () => {
    expect(shuffleArray([42])).toEqual([42]);
  });

  it('produces different orderings over many runs', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const results = new Set<string>();

    for (let i = 0; i < 100; i++) {
      results.add(JSON.stringify(shuffleArray(input)));
    }

    // Should produce multiple unique orderings
    expect(results.size).toBeGreaterThan(50);
  });
});

describe('generateRoomCode', () => {
  it('generates 6 character code', () => {
    const code = generateRoomCode();
    expect(code.length).toBe(6);
  });

  it('generates uppercase alphanumeric code', () => {
    const code = generateRoomCode();
    expect(code).toMatch(/^[A-Z0-9]+$/);
  });

  it('excludes confusing characters (O, I, 0, 1)', () => {
    // Generate many codes to ensure exclusion
    for (let i = 0; i < 100; i++) {
      const code = generateRoomCode();
      expect(code).not.toMatch(/[OI01]/);
    }
  });

  it('generates unique codes', () => {
    const codes = new Set<string>();
    for (let i = 0; i < 100; i++) {
      codes.add(generateRoomCode());
    }
    // Should generate mostly unique codes
    expect(codes.size).toBeGreaterThan(90);
  });
});

describe('generateParticipantId', () => {
  it('starts with p_ prefix', () => {
    const id = generateParticipantId();
    expect(id.startsWith('p_')).toBe(true);
  });

  it('contains timestamp', () => {
    const before = Date.now();
    const id = generateParticipantId();
    const after = Date.now();

    const parts = id.split('_');
    const timestamp = parseInt(parts[1], 10);

    expect(timestamp).toBeGreaterThanOrEqual(before);
    expect(timestamp).toBeLessThanOrEqual(after);
  });

  it('generates unique IDs', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(generateParticipantId());
    }
    expect(ids.size).toBe(100);
  });
});

describe('getTotalMatches', () => {
  it('calculates correct total matches for 8 rounds', () => {
    // 8강: 4 + 2 + 1 = 7 matches
    expect(getTotalMatches(8)).toBe(7);
  });

  it('calculates correct total matches for 16 rounds', () => {
    // 16강: 8 + 4 + 2 + 1 = 15 matches
    expect(getTotalMatches(16)).toBe(15);
  });

  it('calculates correct total matches for 32 rounds', () => {
    // 32강: 16 + 8 + 4 + 2 + 1 = 31 matches
    expect(getTotalMatches(32)).toBe(31);
  });
});

describe('getMatchesInRound', () => {
  it('returns half the round number', () => {
    expect(getMatchesInRound(2)).toBe(1);  // Final: 1 match
    expect(getMatchesInRound(4)).toBe(2);  // Semi-final: 2 matches
    expect(getMatchesInRound(8)).toBe(4);  // Quarter-final: 4 matches
    expect(getMatchesInRound(16)).toBe(8); // Round of 16: 8 matches
    expect(getMatchesInRound(32)).toBe(16); // Round of 32: 16 matches
  });
});

describe('getNextRound', () => {
  it('returns null after final', () => {
    expect(getNextRound(2)).toBeNull();
  });

  it('returns half the current round number', () => {
    expect(getNextRound(4)).toBe(2);
    expect(getNextRound(8)).toBe(4);
    expect(getNextRound(16)).toBe(8);
    expect(getNextRound(32)).toBe(16);
  });
});

describe('getRoundName', () => {
  it('returns 결승 for final', () => {
    expect(getRoundName(2)).toBe('결승');
  });

  it('returns 4강 for semi-final', () => {
    expect(getRoundName(4)).toBe('4강');
  });

  it('returns 8강 for quarter-final', () => {
    expect(getRoundName(8)).toBe('8강');
  });

  it('returns 16강 for round of 16', () => {
    expect(getRoundName(16)).toBe('16강');
  });

  it('returns 32강 for round of 32', () => {
    expect(getRoundName(32)).toBe('32강');
  });

  it('returns generic format for other rounds', () => {
    expect(getRoundName(64)).toBe('64강');
  });
});

describe('prepareItems', () => {
  const mockItems: WorldCupItem[] = Array.from({ length: 20 }, (_, i) => ({
    id: `item_${i}`,
    name: `Item ${i}`,
  }));

  it('returns correct number of items for rounds', () => {
    expect(prepareItems(mockItems, 8).length).toBe(8);
    expect(prepareItems(mockItems, 16).length).toBe(16);
  });

  it('shuffles the items', () => {
    const results = new Set<string>();

    for (let i = 0; i < 20; i++) {
      const prepared = prepareItems(mockItems, 8);
      results.add(prepared.map(item => item.id).join(','));
    }

    // Should produce multiple unique orderings
    expect(results.size).toBeGreaterThan(1);
  });

  it('does not mutate original array', () => {
    const original = [...mockItems];
    prepareItems(mockItems, 8);
    expect(mockItems).toEqual(original);
  });
});

describe('getPresetTheme', () => {
  it('returns default theme when no theme provided', () => {
    expect(getPresetTheme()).toEqual(defaultTheme);
    expect(getPresetTheme(undefined)).toEqual(defaultTheme);
  });

  it('returns provided theme when given', () => {
    const customTheme: PresetTheme = {
      gradient: { from: 'blue-500', to: 'purple-500' },
      accent: 'blue',
    };
    expect(getPresetTheme(customTheme)).toEqual(customTheme);
  });
});

describe('getGradientClass', () => {
  it('generates gradient class with via color', () => {
    const theme: PresetTheme = {
      gradient: { from: 'yellow-500', via: 'orange-500', to: 'red-500' },
      accent: 'yellow',
    };
    expect(getGradientClass(theme)).toBe('from-yellow-500 via-orange-500 to-red-500');
  });

  it('generates gradient class without via color', () => {
    const theme: PresetTheme = {
      gradient: { from: 'blue-500', to: 'purple-500' },
      accent: 'blue',
    };
    expect(getGradientClass(theme)).toBe('from-blue-500 to-purple-500');
  });
});

describe('getGlowClass', () => {
  it('returns glow class from theme', () => {
    const theme: PresetTheme = {
      gradient: { from: 'yellow-500', to: 'red-500' },
      accent: 'yellow',
      glow: { primary: 'yellow-500/30' },
    };
    expect(getGlowClass(theme)).toBe('shadow-yellow-500/30');
  });

  it('returns default glow when not specified', () => {
    const theme: PresetTheme = {
      gradient: { from: 'blue-500', to: 'purple-500' },
      accent: 'blue',
    };
    expect(getGlowClass(theme)).toBe('shadow-orange-500/30');
  });
});

describe('formatTimeRemaining', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns remaining seconds as string', () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const deadline = now + 10000; // 10 seconds from now
    expect(formatTimeRemaining(deadline)).toBe('10');
  });

  it('returns 0 when deadline has passed', () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const deadline = now - 5000; // 5 seconds ago
    expect(formatTimeRemaining(deadline)).toBe('0');
  });

  it('rounds down to nearest second', () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const deadline = now + 5500; // 5.5 seconds from now
    expect(formatTimeRemaining(deadline)).toBe('5');
  });

  it('handles exact deadline', () => {
    const now = Date.now();
    vi.setSystemTime(now);

    expect(formatTimeRemaining(now)).toBe('0');
  });
});

describe('calculateStats', () => {
  const createMockItem = (id: string, name: string): WorldCupItem => ({
    id,
    name,
  });

  const createMockRoomState = (overrides: Partial<RoomState> = {}): RoomState => ({
    code: 'TEST01',
    hostId: 'host_1',
    preset: {
      id: 'test',
      title: 'Test Preset',
      description: 'Test',
      icon: '🎯',
      items: [],
    },
    settings: {
      rounds: 8,
      timeLimit: null,
      maxPlayers: 10,
    },
    players: {
      host_1: {
        id: 'host_1',
        name: 'Host',
        isHost: true,
        joinedAt: Date.now(),
      },
    },
    status: 'finished',
    currentMatch: null,
    bracket: [],
    shuffledItems: [],
    createdAt: Date.now(),
    expiresAt: Date.now() + 86400000,
    ...overrides,
  });

  it('returns null stats for empty bracket', () => {
    const room = createMockRoomState({ bracket: [] });
    const stats = calculateStats(room);

    expect(stats.mvp).toBeNull();
    expect(stats.prophet).toBeNull();
    expect(stats.unique).toBeNull();
    expect(stats.soulmates).toBeNull();
    expect(stats.closestMatch).toBeNull();
    expect(stats.eliminated).toBeNull();
    expect(stats.darkHorse).toBeNull();
  });

  it('finds closest match with smallest vote difference', () => {
    const itemA = createMockItem('1', 'Item A');
    const itemB = createMockItem('2', 'Item B');
    const itemC = createMockItem('3', 'Item C');
    const itemD = createMockItem('4', 'Item D');

    const bracket: BracketMatch[] = [
      { round: 8, matchIndex: 0, itemA, itemB, winner: 'A', votesA: 5, votesB: 2 },
      { round: 8, matchIndex: 1, itemA: itemC, itemB: itemD, winner: 'A', votesA: 4, votesB: 3 }, // closest: diff=1
      { round: 4, matchIndex: 0, itemA, itemB: itemC, winner: 'A', votesA: 3, votesB: 3 }, // tie: diff=0
    ];

    const room = createMockRoomState({ bracket });
    const stats = calculateStats(room);

    expect(stats.closestMatch).not.toBeNull();
    expect(stats.closestMatch?.votesA).toBe(3);
    expect(stats.closestMatch?.votesB).toBe(3);
  });

  it('finds eliminated item with 0 votes in first round', () => {
    const itemA = createMockItem('1', 'Item A');
    const itemB = createMockItem('2', 'Item B');
    const itemC = createMockItem('3', 'Item C');
    const itemD = createMockItem('4', 'Item D');

    const bracket: BracketMatch[] = [
      { round: 8, matchIndex: 0, itemA, itemB, winner: 'A', votesA: 5, votesB: 0 }, // itemB eliminated
      { round: 8, matchIndex: 1, itemA: itemC, itemB: itemD, winner: 'A', votesA: 4, votesB: 3 },
    ];

    const room = createMockRoomState({
      bracket,
      settings: { rounds: 8, timeLimit: null, maxPlayers: 10 },
    });
    const stats = calculateStats(room);

    expect(stats.eliminated).not.toBeNull();
    expect(stats.eliminated?.id).toBe('2');
    expect(stats.eliminated?.name).toBe('Item B');
  });

  it('returns null eliminated when no item has 0 votes', () => {
    const itemA = createMockItem('1', 'Item A');
    const itemB = createMockItem('2', 'Item B');

    const bracket: BracketMatch[] = [
      { round: 8, matchIndex: 0, itemA, itemB, winner: 'A', votesA: 5, votesB: 2 },
    ];

    const room = createMockRoomState({
      bracket,
      settings: { rounds: 8, timeLimit: null, maxPlayers: 10 },
    });
    const stats = calculateStats(room);

    expect(stats.eliminated).toBeNull();
  });

  it('handles complete tournament bracket', () => {
    const items = Array.from({ length: 8 }, (_, i) =>
      createMockItem(`item_${i}`, `Item ${i}`)
    );

    const bracket: BracketMatch[] = [
      // Round of 8 (4 matches)
      { round: 8, matchIndex: 0, itemA: items[0], itemB: items[1], winner: 'A', votesA: 3, votesB: 2 },
      { round: 8, matchIndex: 1, itemA: items[2], itemB: items[3], winner: 'B', votesA: 1, votesB: 4 },
      { round: 8, matchIndex: 2, itemA: items[4], itemB: items[5], winner: 'A', votesA: 5, votesB: 0 },
      { round: 8, matchIndex: 3, itemA: items[6], itemB: items[7], winner: 'A', votesA: 2, votesB: 2 },
      // Semi-final (2 matches)
      { round: 4, matchIndex: 0, itemA: items[0], itemB: items[3], winner: 'A', votesA: 4, votesB: 1 },
      { round: 4, matchIndex: 1, itemA: items[4], itemB: items[6], winner: 'B', votesA: 2, votesB: 3 },
      // Final
      { round: 2, matchIndex: 0, itemA: items[0], itemB: items[6], winner: 'A', votesA: 3, votesB: 2 },
    ];

    const room = createMockRoomState({
      bracket,
      settings: { rounds: 8, timeLimit: null, maxPlayers: 10 },
    });
    const stats = calculateStats(room);

    // Should find eliminated item (items[5] with 0 votes)
    expect(stats.eliminated?.id).toBe('item_5');

    // Should find closest match (multiple ties or small differences)
    expect(stats.closestMatch).not.toBeNull();
  });
});
