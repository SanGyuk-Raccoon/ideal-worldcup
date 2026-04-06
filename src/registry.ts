/**
 * Ably registry for tracking room capacity across all active rooms.
 * Uses presence on a shared channel to aggregate maxPlayers reservations.
 */

import Ably from 'ably';
import { isAblyConfigured, getAblyClient } from '@/lib/ably';

const TOTAL_CAPACITY = 200; // Ably free tier limit
const REGISTRY_CHANNEL = 'ideal-worldcup-registry';

interface RegistryPresenceData {
  roomCode: string;
  maxPlayers: number;
}

let registryChannel: Ably.RealtimeChannel | null = null;

/**
 * Get available capacity from registry.
 * Returns remaining capacity (TOTAL_CAPACITY - sum of all rooms' maxPlayers).
 */
export async function getAvailableCapacity(): Promise<number> {
  if (!isAblyConfigured()) return TOTAL_CAPACITY;

  try {
    const client = getAblyClient();

    // Ensure connected
    if (client.connection.state !== 'connected') {
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Connection timeout')), 5000);
        client.connection.once('connected', () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    }

    const regChannel = client.channels.get(REGISTRY_CHANNEL);
    await regChannel.attach();
    const members = await regChannel.presence.get();

    let reservedCapacity = 0;
    for (const member of members) {
      const data = member.data as RegistryPresenceData;
      if (data?.maxPlayers) {
        reservedCapacity += data.maxPlayers;
      }
    }

    return Math.max(0, TOTAL_CAPACITY - reservedCapacity);
  } catch (error) {
    console.error('[Registry] Failed to get available capacity:', error);
    return TOTAL_CAPACITY; // Fail open
  }
}

/**
 * Join the registry channel (host only).
 * Advertises this room's maxPlayers via presence.
 */
export async function joinRegistry(
  client: Ably.Realtime,
  roomCode: string,
  maxPlayers: number
): Promise<void> {
  try {
    registryChannel = client.channels.get(REGISTRY_CHANNEL);
    await registryChannel.attach();

    const presenceData: RegistryPresenceData = {
      roomCode,
      maxPlayers,
    };
    await registryChannel.presence.enter(presenceData);
  } catch (error) {
    console.error('[Registry] Failed to join registry:', error);
  }
}

/**
 * Leave the registry channel (host only).
 */
export async function leaveRegistry(): Promise<void> {
  if (!registryChannel) return;

  try {
    await registryChannel.presence.leave();
    registryChannel.detach().catch(() => {});
    registryChannel = null;
  } catch (error) {
    console.error('[Registry] Failed to leave registry:', error);
  }
}

/**
 * Cleanup registry state without async operations (for use in sync cleanup).
 */
export function cleanupRegistry(): void {
  if (registryChannel) {
    registryChannel.presence.leave().catch(() => {});
    registryChannel.detach().catch(() => {});
    registryChannel = null;
  }
}
