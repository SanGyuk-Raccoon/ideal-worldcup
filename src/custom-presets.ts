/**
 * Custom presets management using localStorage
 */

import type { WorldCupPreset, WorldCupItem } from './types';

const STORAGE_KEY = 'ideal-worldcup-custom-presets';

/**
 * Generate a unique ID for custom presets
 */
export function generateCustomId(): string {
  return `custom_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

/**
 * Generate a unique ID for items
 */
export function generateItemId(): string {
  return `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

/**
 * Get all custom presets from localStorage
 */
export function getCustomPresets(): WorldCupPreset[] {
  if (typeof window === 'undefined') return [];

  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];

    const presets = JSON.parse(data);
    if (!Array.isArray(presets)) return [];

    return presets;
  } catch {
    return [];
  }
}

/**
 * Save a custom preset (create or update)
 */
export function saveCustomPreset(preset: WorldCupPreset): void {
  if (typeof window === 'undefined') return;

  const presets = getCustomPresets();
  const existingIndex = presets.findIndex((p) => p.id === preset.id);

  if (existingIndex >= 0) {
    // Update existing
    presets[existingIndex] = preset;
  } else {
    // Add new
    presets.push(preset);
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

/**
 * Delete a custom preset
 */
export function deleteCustomPreset(id: string): void {
  if (typeof window === 'undefined') return;

  const presets = getCustomPresets();
  const filtered = presets.filter((p) => p.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
}

/**
 * Check if a preset is custom (vs built-in)
 */
export function isCustomPreset(id: string): boolean {
  return id.startsWith('custom_');
}

/**
 * Get a custom preset by ID
 */
export function getCustomPresetById(id: string): WorldCupPreset | null {
  const presets = getCustomPresets();
  return presets.find((p) => p.id === id) || null;
}

/**
 * Create a new empty custom preset template
 */
export function createEmptyPreset(): WorldCupPreset {
  return {
    id: generateCustomId(),
    title: '',
    description: '',
    icon: '🎯',
    items: [],
  };
}

/**
 * Create a new empty item template
 */
export function createEmptyItem(): WorldCupItem {
  return {
    id: generateItemId(),
    name: '',
  };
}

/**
 * Validate a preset before saving
 */
export function validatePreset(preset: WorldCupPreset): { valid: boolean; error?: string } {
  if (!preset.title.trim()) {
    return { valid: false, error: 'titleRequired' };
  }

  if (!preset.icon.trim()) {
    return { valid: false, error: 'iconRequired' };
  }

  if (preset.items.length < 8) {
    return { valid: false, error: 'minItemsRequired' };
  }

  const emptyItems = preset.items.filter((item) => !item.name.trim());
  if (emptyItems.length > 0) {
    return { valid: false, error: 'itemNameRequired' };
  }

  return { valid: true };
}
