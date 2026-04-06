import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  generateCustomId,
  generateItemId,
  isCustomPreset,
  validatePreset,
  createEmptyPreset,
  createEmptyItem,
  getCustomPresets,
  saveCustomPreset,
  deleteCustomPreset,
  getCustomPresetById,
} from '../../custom-presets';
import type { WorldCupPreset, WorldCupItem } from '../../types';

// Create localStorage mock factory
function createLocalStorageMock() {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
    _getStore: () => store,
    _setStore: (data: Record<string, string>) => {
      store = data;
    },
  };
}

describe('generateCustomId', () => {
  it('starts with custom_ prefix', () => {
    const id = generateCustomId();
    expect(id.startsWith('custom_')).toBe(true);
  });

  it('contains timestamp', () => {
    const before = Date.now();
    const id = generateCustomId();
    const after = Date.now();

    const parts = id.split('_');
    const timestamp = parseInt(parts[1], 10);

    expect(timestamp).toBeGreaterThanOrEqual(before);
    expect(timestamp).toBeLessThanOrEqual(after);
  });

  it('generates unique IDs', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(generateCustomId());
    }
    expect(ids.size).toBe(100);
  });
});

describe('generateItemId', () => {
  it('starts with item_ prefix', () => {
    const id = generateItemId();
    expect(id.startsWith('item_')).toBe(true);
  });

  it('contains timestamp', () => {
    const before = Date.now();
    const id = generateItemId();
    const after = Date.now();

    const parts = id.split('_');
    const timestamp = parseInt(parts[1], 10);

    expect(timestamp).toBeGreaterThanOrEqual(before);
    expect(timestamp).toBeLessThanOrEqual(after);
  });

  it('generates unique IDs', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(generateItemId());
    }
    expect(ids.size).toBe(100);
  });
});

describe('isCustomPreset', () => {
  it('returns true for custom_ prefixed IDs', () => {
    expect(isCustomPreset('custom_123_abc')).toBe(true);
    expect(isCustomPreset('custom_')).toBe(true);
  });

  it('returns false for non-custom IDs', () => {
    expect(isCustomPreset('builtin_food')).toBe(false);
    expect(isCustomPreset('pokemon')).toBe(false);
    expect(isCustomPreset('')).toBe(false);
    expect(isCustomPreset('Custom_123')).toBe(false); // case sensitive
  });
});

describe('validatePreset', () => {
  const createValidPreset = (): WorldCupPreset => ({
    id: 'custom_123',
    title: 'Test Preset',
    description: 'Test description',
    icon: '🎯',
    items: Array.from({ length: 8 }, (_, i) => ({
      id: `item_${i}`,
      name: `Item ${i}`,
    })),
  });

  it('returns valid for correct preset', () => {
    const preset = createValidPreset();
    expect(validatePreset(preset)).toEqual({ valid: true });
  });

  it('returns error for empty title', () => {
    const preset = createValidPreset();
    preset.title = '';
    expect(validatePreset(preset)).toEqual({ valid: false, error: 'titleRequired' });
  });

  it('returns error for whitespace-only title', () => {
    const preset = createValidPreset();
    preset.title = '   ';
    expect(validatePreset(preset)).toEqual({ valid: false, error: 'titleRequired' });
  });

  it('returns error for empty icon', () => {
    const preset = createValidPreset();
    preset.icon = '';
    expect(validatePreset(preset)).toEqual({ valid: false, error: 'iconRequired' });
  });

  it('returns error for whitespace-only icon', () => {
    const preset = createValidPreset();
    preset.icon = '  ';
    expect(validatePreset(preset)).toEqual({ valid: false, error: 'iconRequired' });
  });

  it('returns error for less than 8 items', () => {
    const preset = createValidPreset();
    preset.items = preset.items.slice(0, 7);
    expect(validatePreset(preset)).toEqual({ valid: false, error: 'minItemsRequired' });
  });

  it('returns error for empty items array', () => {
    const preset = createValidPreset();
    preset.items = [];
    expect(validatePreset(preset)).toEqual({ valid: false, error: 'minItemsRequired' });
  });

  it('returns error for item with empty name', () => {
    const preset = createValidPreset();
    preset.items[3].name = '';
    expect(validatePreset(preset)).toEqual({ valid: false, error: 'itemNameRequired' });
  });

  it('returns error for item with whitespace-only name', () => {
    const preset = createValidPreset();
    preset.items[0].name = '   ';
    expect(validatePreset(preset)).toEqual({ valid: false, error: 'itemNameRequired' });
  });

  it('accepts exactly 8 items', () => {
    const preset = createValidPreset();
    expect(preset.items.length).toBe(8);
    expect(validatePreset(preset)).toEqual({ valid: true });
  });

  it('accepts more than 8 items', () => {
    const preset = createValidPreset();
    preset.items.push({ id: 'extra', name: 'Extra Item' });
    expect(validatePreset(preset)).toEqual({ valid: true });
  });
});

describe('createEmptyPreset', () => {
  it('creates preset with custom_ ID', () => {
    const preset = createEmptyPreset();
    expect(preset.id.startsWith('custom_')).toBe(true);
  });

  it('creates preset with empty title', () => {
    const preset = createEmptyPreset();
    expect(preset.title).toBe('');
  });

  it('creates preset with default icon', () => {
    const preset = createEmptyPreset();
    expect(preset.icon).toBe('🎯');
  });

  it('creates preset with empty items array', () => {
    const preset = createEmptyPreset();
    expect(preset.items).toEqual([]);
  });

  it('creates unique IDs each time', () => {
    const preset1 = createEmptyPreset();
    const preset2 = createEmptyPreset();
    expect(preset1.id).not.toBe(preset2.id);
  });
});

describe('createEmptyItem', () => {
  it('creates item with item_ ID', () => {
    const item = createEmptyItem();
    expect(item.id.startsWith('item_')).toBe(true);
  });

  it('creates item with empty name', () => {
    const item = createEmptyItem();
    expect(item.name).toBe('');
  });

  it('creates unique IDs each time', () => {
    const item1 = createEmptyItem();
    const item2 = createEmptyItem();
    expect(item1.id).not.toBe(item2.id);
  });
});

describe('localStorage operations', () => {
  let localStorageMock: ReturnType<typeof createLocalStorageMock>;

  const createTestPreset = (id: string, title: string): WorldCupPreset => ({
    id,
    title,
    description: '',
    icon: '🎯',
    items: Array.from({ length: 8 }, (_, i) => ({
      id: `item_${id}_${i}`,
      name: `Item ${i}`,
    })),
  });

  beforeEach(() => {
    localStorageMock = createLocalStorageMock();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', localStorageMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('getCustomPresets', () => {
    it('returns empty array when no data in localStorage', () => {
      expect(getCustomPresets()).toEqual([]);
    });

    it('returns empty array when localStorage has invalid JSON', () => {
      localStorageMock._setStore({ 'ideal-worldcup-custom-presets': 'invalid json' });
      expect(getCustomPresets()).toEqual([]);
    });

    it('returns empty array when localStorage has non-array', () => {
      localStorageMock._setStore({ 'ideal-worldcup-custom-presets': '{"not": "array"}' });
      expect(getCustomPresets()).toEqual([]);
    });

    it('returns presets from localStorage', () => {
      const presets = [createTestPreset('1', 'Test 1'), createTestPreset('2', 'Test 2')];
      localStorageMock._setStore({ 'ideal-worldcup-custom-presets': JSON.stringify(presets) });

      const result = getCustomPresets();
      expect(result).toHaveLength(2);
      expect(result[0].title).toBe('Test 1');
      expect(result[1].title).toBe('Test 2');
    });
  });

  describe('saveCustomPreset', () => {
    it('saves new preset to localStorage', () => {
      const preset = createTestPreset('custom_1', 'New Preset');

      saveCustomPreset(preset);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'ideal-worldcup-custom-presets',
        expect.stringContaining('New Preset')
      );
    });

    it('updates existing preset', () => {
      const preset = createTestPreset('custom_1', 'Original');
      localStorageMock._setStore({ 'ideal-worldcup-custom-presets': JSON.stringify([preset]) });

      const updatedPreset = { ...preset, title: 'Updated' };
      saveCustomPreset(updatedPreset);

      const savedData = JSON.parse(localStorageMock._getStore()['ideal-worldcup-custom-presets']);
      expect(savedData).toHaveLength(1);
      expect(savedData[0].title).toBe('Updated');
    });

    it('adds to existing presets without replacing them', () => {
      const existing = createTestPreset('custom_1', 'Existing');
      localStorageMock._setStore({ 'ideal-worldcup-custom-presets': JSON.stringify([existing]) });

      const newPreset = createTestPreset('custom_2', 'New');
      saveCustomPreset(newPreset);

      const savedData = JSON.parse(localStorageMock._getStore()['ideal-worldcup-custom-presets']);
      expect(savedData).toHaveLength(2);
    });
  });

  describe('deleteCustomPreset', () => {
    it('removes preset from localStorage', () => {
      const presets = [
        createTestPreset('custom_1', 'Keep'),
        createTestPreset('custom_2', 'Delete'),
      ];
      localStorageMock._setStore({ 'ideal-worldcup-custom-presets': JSON.stringify(presets) });

      deleteCustomPreset('custom_2');

      const savedData = JSON.parse(localStorageMock._getStore()['ideal-worldcup-custom-presets']);
      expect(savedData).toHaveLength(1);
      expect(savedData[0].id).toBe('custom_1');
    });

    it('does nothing if preset not found', () => {
      const presets = [createTestPreset('custom_1', 'Keep')];
      localStorageMock._setStore({ 'ideal-worldcup-custom-presets': JSON.stringify(presets) });

      deleteCustomPreset('custom_nonexistent');

      const savedData = JSON.parse(localStorageMock._getStore()['ideal-worldcup-custom-presets']);
      expect(savedData).toHaveLength(1);
    });
  });

  describe('getCustomPresetById', () => {
    it('returns preset when found', () => {
      const presets = [
        createTestPreset('custom_1', 'First'),
        createTestPreset('custom_2', 'Second'),
      ];
      localStorageMock._setStore({ 'ideal-worldcup-custom-presets': JSON.stringify(presets) });

      const result = getCustomPresetById('custom_2');
      expect(result?.title).toBe('Second');
    });

    it('returns null when not found', () => {
      const presets = [createTestPreset('custom_1', 'First')];
      localStorageMock._setStore({ 'ideal-worldcup-custom-presets': JSON.stringify(presets) });

      const result = getCustomPresetById('custom_nonexistent');
      expect(result).toBeNull();
    });

    it('returns null for empty storage', () => {
      expect(getCustomPresetById('custom_1')).toBeNull();
    });
  });
});

describe('SSR safety (window undefined)', () => {
  beforeEach(() => {
    vi.stubGlobal('window', undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getCustomPresets returns empty array', () => {
    expect(getCustomPresets()).toEqual([]);
  });

  it('saveCustomPreset does not throw', () => {
    const preset: WorldCupPreset = {
      id: 'custom_1',
      title: 'Test',
      description: '',
      icon: '🎯',
      items: [],
    };
    expect(() => saveCustomPreset(preset)).not.toThrow();
  });

  it('deleteCustomPreset does not throw', () => {
    expect(() => deleteCustomPreset('custom_1')).not.toThrow();
  });
});
