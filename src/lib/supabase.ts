/**
 * Supabase client singleton.
 * Uses AsyncStorage for session persistence so anonymous sessions survive app restarts.
 */
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '[vYv] Missing Supabase env vars. Copy .env.example to .env and fill in your project credentials.'
  );
}

// Use localStorage on web (SPA mode, no SSR window issues)
// Use AsyncStorage on native for persistent sessions
const storage = Platform.OS === 'web'
  ? undefined  // Supabase will use localStorage automatically on web
  : AsyncStorage;

export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '', {
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** Database table types */
export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say';
export type GenderPref = 'male' | 'female' | 'other' | 'any';
export type QuickMode = 'chat' | 'voice';

export interface Profile {
  id: string;
  codename: string;
  avatar_color: string;
  gender: Gender;
  created_at: string;
}

export interface Room {
  id: string;
  name: string;
  description: string | null;
  category: string;
  is_voice_enabled: boolean;
  member_count: number;
  created_at: string;
}

export interface Message {
  id: string;
  room_id: string;
  user_id: string;
  content: string;
  type: 'text' | 'system';
  created_at: string;
  // Joined from profiles
  profile?: Profile;
}

export interface VoiceSession {
  id: string;
  room_id: string;
  user_id: string;
  livekit_identity: string;
  joined_at: string;
  left_at: string | null;
}

export interface QuickQueue {
  id: string;
  user_id: string;
  mode: QuickMode;
  gender_pref: GenderPref;
  status: 'waiting' | 'matched' | 'cancelled';
  matched_with: string | null;
  matched_room_id: string | null;
  created_at: string;
  expires_at: string;
}

export interface PrivateRoom {
  id: string;
  mode: QuickMode;
  user_a: string;
  user_b: string;
  created_at: string;
  ended_at: string | null;
}
