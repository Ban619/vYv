/**
 * Authentication context for vYv.
 * Automatically signs users in anonymously on first launch.
 * No email, phone number, or personal data is required.
 */
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, type Profile } from '@/lib/supabase';
import { generateCodename, pickAvatarColor } from '@/utils/codename';

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  regenerateIdentity: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  refreshProfile: async () => {},
  regenerateIdentity: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchOrCreateProfile = useCallback(async (userId: string) => {
    // Try to fetch existing profile
    const { data: existing } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (existing) {
      setProfile(existing as Profile);
      return;
    }

    // Create new profile with random codename
    const codename = generateCodename();
    const avatar_color = pickAvatarColor();

    const { data: newProfile, error } = await supabase
      .from('profiles')
      .insert({ id: userId, codename, avatar_color })
      .select()
      .single();

    if (error) {
      console.error('[Auth] Failed to create profile:', error);
    } else {
      setProfile(newProfile as Profile);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await fetchOrCreateProfile(user.id);
  }, [user, fetchOrCreateProfile]);

  const regenerateIdentity = useCallback(async () => {
    if (!user) return;
    const codename = generateCodename();
    const avatar_color = pickAvatarColor();

    const { data, error } = await supabase
      .from('profiles')
      .update({ codename, avatar_color })
      .eq('id', user.id)
      .select()
      .single();

    if (!error && data) {
      setProfile(data as Profile);
    }
  }, [user]);

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      // Check for existing session first
      const { data: { session } } = await supabase.auth.getSession();

      if (session?.user) {
        if (mounted) setUser(session.user);
        await fetchOrCreateProfile(session.user.id);
      } else {
        // Sign in anonymously
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error) {
          console.error('[Auth] Anonymous sign-in failed:', error);
        } else if (data.user) {
          if (mounted) setUser(data.user);
          await fetchOrCreateProfile(data.user.id);
        }
      }

      if (mounted) setLoading(false);
    };

    initAuth();

    // Listen for auth state changes (token refresh, etc.)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return;
        setUser(session?.user ?? null);
        if (session?.user && event === 'SIGNED_IN') {
          await fetchOrCreateProfile(session.user.id);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchOrCreateProfile]);

  return (
    <AuthContext.Provider value={{ user, profile, loading, refreshProfile, regenerateIdentity }}>
      {children}
    </AuthContext.Provider>
  );
}
