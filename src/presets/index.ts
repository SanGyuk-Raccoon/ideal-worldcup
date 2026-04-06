import type { WorldCupPreset, BuiltInWorldCupPreset } from '../types';
import { foodPreset } from './food';
import { bandVillainPreset } from './band-villain';
import { getCustomPresets } from '../custom-presets';

// Built-in presets are typed strictly to enforce required imageUrl
// Order matters: first item shows first on screen
export const builtInPresets: Record<string, BuiltInWorldCupPreset> = {
  'band-villain': bandVillainPreset,
  food: foodPreset,
};

export function getPreset(id: string): WorldCupPreset | undefined {
  // Check built-in presets first
  if (builtInPresets[id]) {
    return builtInPresets[id];
  }

  // Check custom presets
  const customPresets = getCustomPresets();
  return customPresets.find((p) => p.id === id);
}

export function getBuiltInPresets(): WorldCupPreset[] {
  return Object.values(builtInPresets);
}

export function getAllPresets(): WorldCupPreset[] {
  return [...Object.values(builtInPresets), ...getCustomPresets()];
}

export { foodPreset, bandVillainPreset };
