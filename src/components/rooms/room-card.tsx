/**
 * Room card component for the rooms list.
 * Glassmorphism-style card with room info and live user count.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useTheme } from '@/hooks/use-theme';
import type { Room } from '@/lib/supabase';

const CATEGORY_COLORS: Record<string, string> = {
  general: '#7C3AED',
  gaming: '#0891B2',
  music: '#BE185D',
  tech: '#059669',
  art: '#EA580C',
  sports: '#2563EB',
  random: '#9333EA',
};

interface RoomCardProps {
  room: Room;
  activeVoiceCount?: number;
  onPress: () => void;
}

export function RoomCard({ room, activeVoiceCount = 0, onPress }: RoomCardProps) {
  const theme = useTheme();
  const categoryColor = CATEGORY_COLORS[room.category] ?? '#7C3AED';

  return (
    <Pressable
      id={`room-card-${room.id}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.border,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Enter ${room.name} room`}
    >
      {/* Category dot */}
      <View style={[styles.categoryIndicator, { backgroundColor: categoryColor }]} />

      <View style={styles.content}>
        {/* Header row */}
        <View style={styles.headerRow}>
          <View style={styles.titleRow}>
            <Text style={[styles.roomName, { color: theme.text }]} numberOfLines={1}>
              {room.name}
            </Text>
            <View style={[styles.categoryBadge, { backgroundColor: categoryColor + '22' }]}>
              <Text style={[styles.categoryText, { color: categoryColor }]}>
                {room.category}
              </Text>
            </View>
          </View>

          {/* Voice active indicator */}
          {activeVoiceCount > 0 && (
            <View style={[styles.voiceBadge, { backgroundColor: theme.voiceActive + '22' }]}>
              <View style={[styles.voiceDot, { backgroundColor: theme.voiceActive }]} />
              <Text style={[styles.voiceText, { color: theme.voiceActive }]}>
                {activeVoiceCount}
              </Text>
              <SymbolView
                name={{ ios: 'mic.fill', android: 'mic', web: 'mic' }}
                size={11}
                tintColor={theme.voiceActive}
              />
            </View>
          )}
        </View>

        {/* Description */}
        {room.description && (
          <Text style={[styles.description, { color: theme.textSecondary }]} numberOfLines={2}>
            {room.description}
          </Text>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <SymbolView
            name={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
            size={12}
            tintColor={theme.textSecondary}
          />
          <Text style={[styles.memberCount, { color: theme.textSecondary }]}>
            {room.member_count} online
          </Text>
        </View>
      </View>

      {/* Chevron */}
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        size={14}
        tintColor={theme.textSecondary}
        style={styles.chevron}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 10,
  },
  categoryIndicator: {
    width: 4,
    alignSelf: 'stretch',
  },
  content: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  roomName: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
    flex: 1,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  voiceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  voiceDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  voiceText: {
    fontSize: 11,
    fontWeight: '700',
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  memberCount: {
    fontSize: 12,
  },
  chevron: {
    marginRight: 14,
  },
});
