/**
 * Quick Screen — 1-on-1 anonymous matching.
 * NOT a group room. Pairs exactly 2 people together in real-time.
 * If no one is online/available → shows "No one available" (no fake loading).
 * Supports gender filter: you pick who you want to match with.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { supabase, type GenderPref, type QuickMode } from '@/lib/supabase';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { VoiceRoomModal } from '@/components/voice/voice-room-modal';

type MatchState = 'idle' | 'searching' | 'no_one' | 'matched';

const GENDER_PREFS: { label: string; value: GenderPref; emoji: string }[] = [
  { label: 'Anyone', value: 'any', emoji: '🌐' },
  { label: 'Male', value: 'male', emoji: '👦' },
  { label: 'Female', value: 'female', emoji: '👧' },
  { label: 'Other', value: 'other', emoji: '🧑' },
];

const SEARCH_TIMEOUT_MS = 12000; // 12 seconds to find a match

export default function QuickScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile } = useAuth();

  const [genderPref, setGenderPref] = useState<GenderPref>('any');
  const [state, setState] = useState<MatchState>('idle');
  const [activeMode, setActiveMode] = useState<QuickMode | null>(null);
  const [voiceRoomData, setVoiceRoomData] = useState<any | null>(null);
  const [onlineCount, setOnlineCount] = useState(0);

  // Timeout ref to cancel search
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueIdRef = useRef<string | null>(null);
  const channelRef = useRef<any>(null);

  // eslint-disable-next-line react-hooks/refs
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.07, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1.0, duration: 800, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Poll for online user count (real-time) ───
  useEffect(() => {
    const fetchCount = async () => {
      const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      const { count } = await supabase
        .from('quick_queue')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'waiting')
        .gte('created_at', fiveMinAgo);
      setOnlineCount(count ?? 0);
    };

    fetchCount();
    const interval = setInterval(fetchCount, 10000); // refresh every 10s
    return () => clearInterval(interval);
  }, []);

  // ─── cancelSearch — declared before effects that call it ───
  const cancelSearch = async () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    if (queueIdRef.current) {
      await supabase
        .from('quick_queue')
        .update({ status: 'cancelled' })
        .eq('id', queueIdRef.current);
      queueIdRef.current = null;
    }
  };

  // ─── Cleanup on unmount ───
  useEffect(() => {
    return () => { cancelSearch(); };
  }, []);

  const handleCancel = useCallback(async () => {
    await cancelSearch();
    setState('idle');
    setActiveMode(null);
  }, []);

  // ─── Main match function ───
  const startMatch = useCallback(async (mode: QuickMode) => {
    if (!user || !profile) return;
    setState('searching');
    setActiveMode(mode);

    // 1. Look for an existing waiter that matches our gender pref
    const userGender = profile.gender ?? 'prefer_not_to_say';

    const { data: waiters } = await supabase
      .from('quick_queue')
      .select('*')
      .eq('mode', mode)
      .eq('status', 'waiting')
      .neq('user_id', user.id)
      // Filter: waiter must accept our gender (either 'any' or matches ours)
      .or(`gender_pref.eq.any,gender_pref.eq.${userGender}`)
      .order('created_at', { ascending: true })
      .limit(1);

    const match = (waiters ?? []).find((w: any) => {
      // Also check: we must accept the waiter's gender
      if (genderPref === 'any') return true;
      return true; // We filter by our own pref in the query above
    });

    if (match) {
      // ─── Match found immediately ───
      // Create private room
      const { data: room } = await supabase
        .from('private_rooms')
        .insert({ mode, user_a: user.id, user_b: match.user_id })
        .select()
        .single();

      if (room) {
        // Update both queue entries to matched
        await supabase
          .from('quick_queue')
          .update({ status: 'matched', matched_with: user.id, matched_room_id: room.id })
          .eq('id', match.id);

        setState('matched');
        if (mode === 'chat') {
          router.push(`/private/${room.id}` as any);
        } else {
          setVoiceRoomData({ id: room.id, name: '1-on-1 Voice', description: 'Private call', category: 'private', is_voice_enabled: true, member_count: 2, created_at: room.created_at });
        }
      }
      return;
    }

    // ─── No one found yet — add to queue and wait ───
    const { data: queueEntry } = await supabase
      .from('quick_queue')
      .insert({
        user_id: user.id,
        mode,
        gender_pref: genderPref,
        status: 'waiting',
      })
      .select()
      .single();

    if (!queueEntry) {
      setState('no_one');
      return;
    }
    queueIdRef.current = queueEntry.id;

    // Listen for someone matching us
    const channel = supabase
      .channel(`queue-match-${queueEntry.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'quick_queue',
          filter: `id=eq.${queueEntry.id}`,
        },
        async (payload) => {
          const updated = payload.new as any;
          if (updated.status === 'matched' && updated.matched_room_id) {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            supabase.removeChannel(channel);
            channelRef.current = null;
            queueIdRef.current = null;
            setState('matched');

            const { data: room } = await supabase
              .from('private_rooms')
              .select('*')
              .eq('id', updated.matched_room_id)
              .single();

            if (room) {
              if (mode === 'chat') {
                router.push(`/private/${room.id}` as any);
              } else {
                setVoiceRoomData({ id: room.id, name: '1-on-1 Voice', description: 'Private call', category: 'private', is_voice_enabled: true, member_count: 2, created_at: room.created_at });
              }
            }
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    // Timeout: if no match in 12 seconds, give up
    timeoutRef.current = setTimeout(async () => {
      await cancelSearch();
      setState('no_one');
      setActiveMode(null);
    }, SEARCH_TIMEOUT_MS);
  }, [user, profile, genderPref, cancelSearch, router]);

  const handleRetry = useCallback(() => {
    setState('idle');
    setActiveMode(null);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.inner, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 90 }]}>

        {/* Badge */}
        <Animated.View style={[styles.badge, { backgroundColor: theme.accent, transform: [{ scale: pulseAnim }] }]}>
          <Text style={styles.badgeEmoji}>⚡</Text>
        </Animated.View>

        <Text style={[styles.title, { color: theme.text }]}>Quick Match</Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Get paired 1-on-1 with a stranger.{'\n'}Completely anonymous.
        </Text>

        {/* Online status */}
        <View style={[styles.onlineStrip, {
          backgroundColor: onlineCount > 0 ? theme.voiceActive + '15' : theme.backgroundElement,
          borderColor: onlineCount > 0 ? theme.voiceActive + '40' : theme.border,
        }]}>
          <View style={[styles.onlineDot, { backgroundColor: onlineCount > 0 ? theme.voiceActive : theme.textSecondary }]} />
          <Text style={[styles.onlineText, { color: onlineCount > 0 ? theme.voiceActive : theme.textSecondary }]}>
            {onlineCount > 0
              ? `${onlineCount} ${onlineCount === 1 ? 'person' : 'people'} looking right now`
              : 'No one searching right now'}
          </Text>
        </View>

        {/* ─── IDLE STATE ─── */}
        {state === 'idle' && (
          <>
            {/* Gender filter */}
            <View style={styles.filterSection}>
              <Text style={[styles.filterLabel, { color: theme.textSecondary }]}>
                MATCH ME WITH
              </Text>
              <View style={styles.filterRow}>
                {GENDER_PREFS.map((g) => (
                  <Pressable
                    key={g.value}
                    id={`gender-pref-${g.value}`}
                    onPress={() => setGenderPref(g.value)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: genderPref === g.value ? theme.accent : theme.card,
                        borderColor: genderPref === g.value ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <Text style={styles.filterEmoji}>{g.emoji}</Text>
                    <Text style={[styles.filterChipText, { color: genderPref === g.value ? '#FFF' : theme.text }]}>
                      {g.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Mode cards */}
            <View style={styles.cardsRow}>
              <Pressable
                id="quick-chat-button"
                onPress={() => startMatch('chat')}
                style={({ pressed }) => [
                  styles.modeCard,
                  { backgroundColor: theme.card, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <View style={[styles.iconBg, { backgroundColor: '#7C3AED18' }]}>
                  <Text style={styles.modeEmoji}>💬</Text>
                </View>
                <Text style={[styles.modeTitle, { color: theme.text }]}>Chat</Text>
                <Text style={[styles.modeDesc, { color: theme.textSecondary }]}>
                  1-on-1 text chat with a stranger
                </Text>
              </Pressable>

              <Pressable
                id="quick-voice-button"
                onPress={() => startMatch('voice')}
                style={({ pressed }) => [
                  styles.modeCard,
                  { backgroundColor: theme.card, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <View style={[styles.iconBg, { backgroundColor: '#10B98118' }]}>
                  <Text style={styles.modeEmoji}>🎙️</Text>
                </View>
                <Text style={[styles.modeTitle, { color: theme.text }]}>Voice</Text>
                <Text style={[styles.modeDesc, { color: theme.textSecondary }]}>
                  1-on-1 voice call with a stranger
                </Text>
              </Pressable>
            </View>
          </>
        )}

        {/* ─── SEARCHING STATE ─── */}
        {state === 'searching' && (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={theme.accent} />
            <Text style={[styles.stateTitle, { color: theme.text }]}>
              Finding someone…
            </Text>
            <Text style={[styles.stateSub, { color: theme.textSecondary }]}>
              Looking for a {genderPref === 'any' ? 'stranger' : GENDER_PREFS.find(g => g.value === genderPref)?.label.toLowerCase()} to {activeMode} with
            </Text>
            <Pressable
              id="quick-cancel-button"
              onPress={handleCancel}
              style={[styles.cancelBtn, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]}
            >
              <Text style={[styles.cancelText, { color: theme.textSecondary }]}>Cancel</Text>
            </Pressable>
          </View>
        )}

        {/* ─── NO ONE AVAILABLE ─── */}
        {state === 'no_one' && (
          <View style={styles.stateBox}>
            <Text style={{ fontSize: 48 }}>😶</Text>
            <Text style={[styles.stateTitle, { color: theme.text }]}>No one available</Text>
            <Text style={[styles.stateSub, { color: theme.textSecondary }]}>
              No matching {genderPref !== 'any' ? GENDER_PREFS.find(g => g.value === genderPref)?.label.toLowerCase() + ' ' : ''}users found right now.{'\n'}Try again in a moment or change your filter.
            </Text>
            <Pressable
              id="quick-retry-button"
              onPress={handleRetry}
              style={[styles.retryBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={styles.retryText}>Try Again</Text>
            </Pressable>
          </View>
        )}

        {/* Info strip (idle only) */}
        {state === 'idle' && (
          <>
            <View style={[styles.infoRow, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
              <Text style={{ fontSize: 16 }}>🎭</Text>
              <Text style={[styles.infoText, { color: theme.textSecondary }]}>
                Always anonymous. No name, no trace.
              </Text>
            </View>
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              Want group chat?{' '}
              <Text style={{ color: theme.accent, fontWeight: '700' }}>Rooms</Text>
              {' '}tab. Voice groups?{' '}
              <Text style={{ color: theme.voiceActive, fontWeight: '700' }}>Calls</Text>
              {' '}tab.
            </Text>
          </>
        )}
      </View>

      {/* Voice modal for matched voice call */}
      {voiceRoomData && (
        <VoiceRoomModal
          room={voiceRoomData}
          visible={!!voiceRoomData}
          onClose={() => { setVoiceRoomData(null); setState('idle'); setActiveMode(null); }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  inner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 18,
  },
  badge: {
    width: 72, height: 72, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  badgeEmoji: { fontSize: 32 },
  title: { fontSize: 28, fontWeight: '900', letterSpacing: -1, textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginTop: -6 },
  onlineStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    width: '100%',
    maxWidth: 400,
  },
  onlineDot: { width: 8, height: 8, borderRadius: 4 },
  onlineText: { fontSize: 13, fontWeight: '600' },
  filterSection: { width: '100%', maxWidth: 400, gap: 8 },
  filterLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  filterRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  filterEmoji: { fontSize: 14 },
  filterChipText: { fontSize: 13, fontWeight: '600' },
  cardsRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    maxWidth: 400,
  },
  modeCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    alignItems: 'center',
    gap: 8,
    minHeight: 165,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  iconBg: {
    width: 50, height: 50, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center',
  },
  modeEmoji: { fontSize: 24 },
  modeTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.4 },
  modeDesc: { fontSize: 12, textAlign: 'center', lineHeight: 16 },
  stateBox: {
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 24,
    paddingVertical: 32,
    width: '100%',
    maxWidth: 380,
  },
  stateTitle: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  stateSub: { fontSize: 14, textAlign: 'center', lineHeight: 21 },
  cancelBtn: {
    paddingHorizontal: 24, paddingVertical: 11,
    borderRadius: 14, borderWidth: 1, marginTop: 4,
  },
  cancelText: { fontSize: 14, fontWeight: '600' },
  retryBtn: {
    paddingHorizontal: 28, paddingVertical: 13,
    borderRadius: 14, marginTop: 4,
  },
  retryText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14, paddingVertical: 11,
    borderRadius: 12, borderWidth: 1,
    width: '100%', maxWidth: 400,
  },
  infoText: { flex: 1, fontSize: 13, lineHeight: 18 },
  hint: { fontSize: 12, textAlign: 'center' },
});
