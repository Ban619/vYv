/**
 * LiveKit utilities for voice chat.
 * registerGlobals() must be called before any LiveKit components are used.
 */
import { Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * Register LiveKit WebRTC globals.
 * Call this once at app startup, before rendering any LiveKit components.
 * This is a no-op on web.
 */
export async function registerLiveKitGlobals() {
  if (Platform.OS === 'web') return;
  try {
    const { registerGlobals } = await import('@livekit/react-native');
    registerGlobals();
  } catch (e) {
    console.warn('[LiveKit] Failed to register globals (may not be in a dev build):', e);
  }
}

export const LIVEKIT_URL = process.env.EXPO_PUBLIC_LIVEKIT_URL ?? '';

/**
 * Fetches a LiveKit access token from our Supabase Edge Function.
 * The edge function verifies the user's Supabase JWT and returns a signed LiveKit token.
 */
export async function getLiveKitToken(roomId: string, identity: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.functions.invoke('livekit-token', {
      body: { room_id: roomId, identity },
    });

    if (error) {
      console.error('[LiveKit] Token fetch error:', error);
      return null;
    }

    return data?.token ?? null;
  } catch (e) {
    console.error('[LiveKit] Token fetch exception:', e);
    return null;
  }
}
