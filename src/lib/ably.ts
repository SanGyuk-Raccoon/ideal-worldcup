import Ably from 'ably';

let ablyClient: Ably.Realtime | null = null;
const STORAGE_KEY = 'iwc_custom_ably_key';

/**
 * Get the custom Ably key from localStorage
 */
export function getUserAblyKey(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(STORAGE_KEY);
}

/**
 * Save a custom Ably key to localStorage
 */
export function setUserAblyKey(key: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, key);
  // Force client recreation on next get
  closeAblyClient();
}

/**
 * Clear the custom Ably key
 */
export function clearUserAblyKey(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  closeAblyClient();
}

/**
 * Get or create an Ably Realtime client
 * Priority: Custom key from localStorage > Environment variable
 * @param clientId - Unique identifier for this client
 */
export function getAblyClient(clientId?: string): Ably.Realtime {
  if (ablyClient) {
    return ablyClient;
  }

  const customKey = getUserAblyKey();
  const envKey = process.env.NEXT_PUBLIC_ABLY_API_KEY;
  const apiKey = customKey || envKey;

  if (!apiKey) {
    throw new Error('Ably API Key is not configured. Please provide a custom key in settings.');
  }

  ablyClient = new Ably.Realtime({
    key: apiKey,
    clientId: clientId || `anonymous-${Date.now()}`,
  });

  return ablyClient;
}

/**
 * Close the Ably client connection
 */
export function closeAblyClient(): void {
  if (ablyClient) {
    try {
      ablyClient.close();
    } catch (e) {
      console.error('Failed to close Ably client:', e);
    }
    ablyClient = null;
  }
}

/**
 * Check if Ably is configured (either via env or custom key)
 */
export function isAblyConfigured(): boolean {
  return !!(getUserAblyKey() || process.env.NEXT_PUBLIC_ABLY_API_KEY);
}
