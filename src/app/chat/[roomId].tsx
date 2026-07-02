/**
 * Chat Room Screen
 * Real-time text chat using Supabase Realtime + Postgres changes.
 * Route: /chat/[roomId]
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import { supabase, type Message, type Room } from '@/lib/supabase';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { MessageBubble } from '@/components/chat/message-bubble';
import { MessageInput } from '@/components/chat/message-input';
import { VoiceRoomModal } from '@/components/voice/voice-room-modal';

export default function ChatRoomScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const { user } = useAuth();

  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const flatListRef = useRef<FlatList>(null);

  // Fetch room info
  useEffect(() => {
    if (!roomId) return;
    supabase
      .from('rooms')
      .select('*')
      .eq('id', roomId)
      .single()
      .then(({ data }) => {
        if (data) setRoom(data as Room);
      });
  }, [roomId]);

  // Fetch initial messages with profiles
  const fetchMessages = useCallback(async () => {
    if (!roomId) { setLoading(false); return; }
    const { data, error } = await supabase
      .from('messages')
      .select('*, profile:profiles(*)')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(100);

    if (!error && data) {
      setMessages(data as Message[]);
    }
    setLoading(false);
  }, [roomId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  // Realtime subscription
  useEffect(() => {
    if (!roomId) return;

    const channel = supabase
      .channel(`room:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `room_id=eq.${roomId}`,
        },
        async (payload) => {
          // Fetch profile for the new message
          const { data: msgWithProfile } = await supabase
            .from('messages')
            .select('*, profile:profiles(*)')
            .eq('id', payload.new.id)
            .single();

          if (msgWithProfile) {
            setMessages((prev) => [...prev, msgWithProfile as Message]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  // Auto-scroll on new messages
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  const handleSend = useCallback(
    async (text: string) => {
      if (!user || !roomId || !text.trim()) return;
      setSending(true);

      const { error } = await supabase.from('messages').insert({
        room_id: roomId,
        user_id: user.id,
        content: text.trim(),
        type: 'text',
      });

      if (error) {
        console.error('[Chat] Send error:', error);
      }
      setSending(false);
    },
    [user, roomId]
  );

  const renderMessage = useCallback(
    ({ item, index }: { item: Message; index: number }) => {
      const isOwn = item.user_id === user?.id;
      const prevMessage = messages[index - 1];
      const showAvatar =
        !isOwn &&
        (!prevMessage ||
          prevMessage.user_id !== item.user_id ||
          new Date(item.created_at).getTime() - new Date(prevMessage.created_at).getTime() > 60000);

      return <MessageBubble message={item} isOwn={isOwn} showAvatar={showAvatar} />;
    },
    [user?.id, messages]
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
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.tabBar,
            borderBottomColor: theme.border,
            paddingTop: insets.top + 8,
          },
        ]}
      >
        <Pressable
          id="chat-back-button"
          onPress={() => router.back()}
          style={[styles.headerButton, { backgroundColor: theme.backgroundElement }]}
          accessibilityLabel="Go back"
        >
          <SymbolView
            name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
            size={16}
            tintColor={theme.text}
          />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
            {room?.name ?? 'Chat'}
          </Text>
          {room?.category && (
            <Text style={[styles.headerSubtitle, { color: theme.textSecondary }]}>
              {room.category}
            </Text>
          )}
        </View>

        {room?.is_voice_enabled && (
          <Pressable
            id="start-voice-call-button"
            onPress={() => setVoiceOpen(true)}
            style={[styles.headerButton, { backgroundColor: theme.accent + '22' }]}
            accessibilityLabel="Start voice call"
          >
            <SymbolView
              name={{ ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' } as any}
              size={18}
              tintColor={theme.accent}
            />
          </Pressable>
        )}
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {/* Messages list */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <SymbolView
                name={{ ios: 'bubble.left', android: 'chat_bubble_outline', web: 'chat_bubble_outline' }}
                size={40}
                tintColor={theme.textSecondary}
              />
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No messages yet.{'\n'}Be the first to say something!
              </Text>
            </View>
          }
        />

        {/* Message input */}
        <MessageInput onSend={handleSend} disabled={sending} />
      </KeyboardAvoidingView>

      {/* Voice room modal */}
      {room && (
        <VoiceRoomModal
          room={room}
          visible={voiceOpen}
          onClose={() => setVoiceOpen(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 10,
    borderBottomWidth: 1,
  },
  headerButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '500',
  },
  messagesList: {
    paddingVertical: 12,
    paddingBottom: 8,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: 12,
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    fontStyle: 'italic',
  },
});
