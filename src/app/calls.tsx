/**
 * Calls Screen — Voice-only rooms.
 * Completely separate from text chat Rooms.
 * Tap any room to join its voice channel.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase, type Room } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import { VoiceRoomModal } from '@/components/voice/voice-room-modal';

interface VoiceRoomInfo {
  room: Room;
  speakerCount: number;
}

// ─── Animated waveform bar ───
function AudioBar({ delay, color }: { delay: number; color: string }) {
  // eslint-disable-next-line react-hooks/refs
  const h = useRef(new Animated.Value(5)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(h, { toValue: 18, duration: 350, useNativeDriver: false }),
        Animated.timing(h, { toValue: 5, duration: 350, useNativeDriver: false }),
      ])
    );
    anim.start();
    return () => anim.stop();
  // h is a stable ref
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <Animated.View style={{ width: 3, height: h, borderRadius: 2, backgroundColor: color }} />;
}

export default function CallsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [voiceRooms, setVoiceRooms] = useState<VoiceRoomInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);

  const fetchRooms = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);

    const { data: rooms } = await supabase
      .from('rooms')
      .select('*')
      .eq('is_voice_enabled', true)
      .order('name', { ascending: true });

    if (!rooms) { setLoading(false); return; }

    const { data: sessions } = await supabase
      .from('voice_sessions')
      .select('room_id')
      .is('left_at', null);

    const countMap: Record<string, number> = {};
    (sessions ?? []).forEach((s: { room_id: string }) => {
      countMap[s.room_id] = (countMap[s.room_id] ?? 0) + 1;
    });

    const list: VoiceRoomInfo[] = rooms
      .map((r: Room) => ({ room: r, speakerCount: countMap[r.id] ?? 0 }))
      .sort((a: VoiceRoomInfo, b: VoiceRoomInfo) => b.speakerCount - a.speakerCount);

    setVoiceRooms(list);
    setLoading(false);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchRooms(true); }, [fetchRooms]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRooms();
    setRefreshing(false);
  }, [fetchRooms]);

  const renderRoom = useCallback(({ item }: { item: VoiceRoomInfo }) => {
    const isActive = item.speakerCount > 0;
    return (
      <Pressable
        id={`call-room-${item.room.id}`}
        onPress={() => setSelectedRoom(item.room)}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: theme.card,
            borderColor: isActive ? theme.voiceActive + '66' : theme.border,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        {/* Left: icon + info */}
        <View style={styles.cardLeft}>
          <View style={[
            styles.iconBg,
            { backgroundColor: isActive ? theme.voiceActive + '20' : theme.backgroundElement },
          ]}>
            <Text style={styles.iconEmoji}>{isActive ? '🔴' : '🎙️'}</Text>
          </View>
          <View style={styles.cardInfo}>
            <Text style={[styles.cardName, { color: theme.text }]} numberOfLines={1}>
              {item.room.name}
            </Text>
            <Text style={[styles.cardSub, { color: isActive ? theme.voiceActive : theme.textSecondary }]}>
              {isActive
                ? `${item.speakerCount} speaker${item.speakerCount !== 1 ? 's' : ''} live`
                : 'Empty — be the first!'}
            </Text>
          </View>
        </View>

        {/* Right: waveform + join button */}
        <View style={styles.cardRight}>
          {isActive && (
            <View style={styles.waveRow}>
              {[0, 1, 2].map((i) => (
                <AudioBar key={i} delay={i * 140} color={theme.voiceActive} />
              ))}
            </View>
          )}
          <View style={[styles.joinBtn, { backgroundColor: isActive ? theme.voiceActive : theme.accent }]}>
            <Text style={styles.joinBtnText}>{isActive ? 'Join' : 'Start'}</Text>
          </View>
        </View>
      </Pressable>
    );
  }, [theme]);

  const liveCount = voiceRooms.filter((r) => r.speakerCount > 0).length;

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.voiceActive} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <FlatList
        data={voiceRooms}
        keyExtractor={(item) => item.room.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 90 }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme.voiceActive} />
        }
        ListHeaderComponent={
          <View style={{ paddingTop: insets.top + 16, paddingBottom: 8 }}>
            {/* Header */}
            <View style={styles.header}>
              <View style={[styles.headerIcon, { backgroundColor: theme.voiceActive + '20' }]}>
                <Text style={{ fontSize: 22 }}>🎙️</Text>
              </View>
              <View>
                <Text style={[styles.screenTitle, { color: theme.text }]}>Voice Calls</Text>
                <Text style={[styles.screenSub, { color: theme.textSecondary }]}>
                  Talk anonymously — real-time voice rooms
                </Text>
              </View>
            </View>

            {/* Live count strip */}
            {liveCount > 0 && (
              <View style={[styles.liveStrip, { backgroundColor: theme.voiceActive + '15', borderColor: theme.voiceActive + '40' }]}>
                <View style={[styles.liveDot, { backgroundColor: theme.voiceActive }]} />
                <Text style={[styles.liveText, { color: theme.voiceActive }]}>
                  {liveCount} room{liveCount !== 1 ? 's' : ''} live right now
                </Text>
              </View>
            )}

            <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
              ALL VOICE ROOMS
            </Text>
          </View>
        }
        renderItem={renderRoom}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={{ fontSize: 48 }}>🎙️</Text>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No Voice Rooms</Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              Pull to refresh or check your connection.
            </Text>
          </View>
        }
      />

      {selectedRoom && (
        <VoiceRoomModal
          room={selectedRoom}
          visible={!!selectedRoom}
          onClose={() => setSelectedRoom(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  headerIcon: {
    width: 50, height: 50, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  screenSub: { fontSize: 13, marginTop: 2 },
  liveStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  liveDot: {
    width: 8, height: 8, borderRadius: 4,
  },
  liveText: { fontSize: 13, fontWeight: '600' },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 10,
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBg: {
    width: 48, height: 48, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  iconEmoji: { fontSize: 22 },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 16, fontWeight: '700', letterSpacing: -0.3 },
  cardSub: { fontSize: 12, marginTop: 2 },
  cardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 22,
  },
  joinBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
  },
  joinBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  empty: {
    alignItems: 'center',
    paddingTop: 60,
    gap: 12,
    paddingHorizontal: 32,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptySub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
