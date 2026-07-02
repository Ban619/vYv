import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase, type Room } from '@/lib/supabase';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { RoomCard } from '@/components/rooms/room-card';
import { Avatar } from '@/components/avatar';

// Default rooms to seed if table is empty
const DEFAULT_ROOMS: Omit<Room, 'id' | 'created_at'>[] = [
  { name: '# General', description: 'Anything goes — say hello!', category: 'general', is_voice_enabled: true, member_count: 0 },
  { name: '# Gaming', description: 'Talk games, share clips, find teammates', category: 'gaming', is_voice_enabled: true, member_count: 0 },
  { name: '# Music', description: 'Share tracks, discuss artists, vibe out', category: 'music', is_voice_enabled: true, member_count: 0 },
  { name: '# Tech', description: 'Code, gadgets, startups, AI — all of it', category: 'tech', is_voice_enabled: true, member_count: 0 },
  { name: '# Art', description: 'Sketches, digital art, design inspiration', category: 'art', is_voice_enabled: true, member_count: 0 },
  { name: '# Random', description: 'Pure chaos. You\'ve been warned.', category: 'random', is_voice_enabled: true, member_count: 0 },
];

export default function RoomsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const headerOpacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(headerOpacity, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  // headerOpacity is a stable Animated.Value ref — intentionally run once
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchRooms = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    const { data, error } = await supabase
      .from('rooms')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('[Rooms] Fetch error:', error);
      setLoading(false);
      return;
    }

    if (!data || data.length === 0) {
      const { data: seeded } = await supabase
        .from('rooms')
        .insert(DEFAULT_ROOMS)
        .select();
      setRooms(seeded ?? []);
    } else {
      setRooms(data as Room[]);
    }
    setLoading(false);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchRooms(true); }, [fetchRooms]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRooms();
    setRefreshing(false);
  }, [fetchRooms]);

  const filteredRooms = rooms.filter(
    (r) =>
      searchQuery === '' ||
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.description ?? '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderHeader = () => (
    <Animated.View style={{ opacity: headerOpacity }}>
      {/* Brand header */}
      <View style={[styles.brandHeader, { paddingTop: insets.top + 12 }]}>
        <View style={styles.brandLeft}>
          <View style={[styles.logoMark, { backgroundColor: theme.accent }]}>
            <Text style={styles.logoText}>vY</Text>
          </View>
          <View>
            <Text style={[styles.appName, { color: theme.text }]}>vYv</Text>
            <Text style={[styles.tagline, { color: theme.textSecondary }]}>anonymous chat</Text>
          </View>
        </View>
        {profile && (
          <Avatar codename={profile.codename} size={36} color={profile.avatar_color} />
        )}
      </View>

      {/* Search bar */}
      <View style={[styles.searchBar, { backgroundColor: theme.inputBackground, borderColor: theme.border }]}>
        <Text style={{ fontSize: 16 }}>🔍</Text>
        <TextInput
          id="rooms-search-input"
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search rooms..."
          placeholderTextColor={theme.textSecondary}
          style={[styles.searchInput, { color: theme.text }]}
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')}>
            <Text style={{ fontSize: 16, color: theme.textSecondary }}>✕</Text>
          </Pressable>
        )}
      </View>

      {/* Section label */}
      <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
        {filteredRooms.length} {filteredRooms.length === 1 ? 'room' : 'rooms'}
      </Text>
    </Animated.View>
  );

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <FlatList
        id="rooms-list"
        data={filteredRooms}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 90 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.accent}
          />
        }
        renderItem={({ item }) => (
          <RoomCard
            room={item}
            onPress={() => router.push(`/chat/${item.id}` as any)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 48 }}>💬</Text>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No Rooms Found</Text>
            <Text style={[styles.emptyBody, { color: theme.textSecondary }]}>
              {searchQuery ? 'Try a different search term.' : 'Pull to refresh or check your Supabase connection.'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 16 },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 20,
  },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logoMark: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  logoText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', letterSpacing: -1 },
  appName: { fontSize: 22, fontWeight: '900', letterSpacing: -1 },
  tagline: { fontSize: 11, letterSpacing: 0.5, textTransform: 'uppercase', fontWeight: '500' },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16,
    borderWidth: 1, marginBottom: 16,
  },
  searchInput: { flex: 1, fontSize: 15, padding: 0 },
  sectionLabel: {
    fontSize: 12, fontWeight: '600', textTransform: 'uppercase',
    letterSpacing: 0.8, marginBottom: 10,
  },
  emptyState: {
    alignItems: 'center', paddingTop: 60, gap: 12, paddingHorizontal: 32,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptyBody: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
