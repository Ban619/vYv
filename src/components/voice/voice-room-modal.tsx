/**
 * Voice Room Modal - full screen overlay for active voice calls.
 * Includes embedded real-time text chat alongside voice.
 * Uses LiveKit for WebRTC voice (requires dev build).
 * Gracefully degrades on web/Expo Go.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/context/auth-context';
import { ParticipantTile } from '@/components/voice/participant-tile';
import { getLiveKitToken, LIVEKIT_URL } from '@/lib/livekit';
import { supabase, type Message, type Room } from '@/lib/supabase';

interface VoiceRoomModalProps {
  room: Room;
  visible: boolean;
  onClose: () => void;
}

interface ParticipantDisplay {
  identity: string;
  codename: string;
  avatarColor?: string;
  isSpeaking: boolean;
  isMuted: boolean;
  isLocal: boolean;
}

// ─── Tab type ───
type ActiveTab = 'voice' | 'chat';

export function VoiceRoomModal({ room, visible, onClose }: VoiceRoomModalProps) {
  const theme = useTheme();
  const { user, profile } = useAuth();
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [livekitAvailable, setLivekitAvailable] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('voice');

  // Chat state
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const [LiveKitComponents, setLiveKitComponents] = useState<{
    LiveKitRoom: React.ComponentType<any>;
    useParticipants: () => any[];
    useLocalParticipant: () => any;
  } | null>(null);

  // ─── Init: LiveKit + Token ───
  useEffect(() => {
    if (!visible) return;

    (async () => {
      try {
        const lk = await import('@livekit/react-native');
        setLiveKitComponents({
          LiveKitRoom: lk.LiveKitRoom,
          useParticipants: lk.useParticipants,
          useLocalParticipant: lk.useLocalParticipant,
        });
        setLivekitAvailable(true);
      } catch {
        setLivekitAvailable(false);
      }

      if (user && profile) {
        const identity = `${profile.codename}::${user.id.slice(0, 8)}`;
        const tok = await getLiveKitToken(room.id, identity);
        setToken(tok);
      }
      setLoading(false);
    })();

    return () => {
      setToken(null);
      setLoading(true);
      setLivekitAvailable(false);
      setMessages([]);
      setInputText('');
    };
  }, [visible, user, profile, room.id]);

  // ─── Fetch messages ───
  const fetchMessages = useCallback(async () => {
    const { data } = await supabase
      .from('messages')
      .select('*, profile:profiles(codename, avatar_color)')
      .eq('room_id', room.id)
      .order('created_at', { ascending: true })
      .limit(100);
    if (data) setMessages(data as Message[]);
  }, [room.id]);

  // ─── Realtime subscription for this room ───
  useEffect(() => {
    if (!visible) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchMessages();

    const channel = supabase
      .channel(`voice-chat-${room.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${room.id}` },
        async (payload) => {
          // Fetch full message with profile join
          const { data } = await supabase
            .from('messages')
            .select('*, profile:profiles(codename, avatar_color)')
            .eq('id', payload.new.id)
            .single();
          if (data) {
            setMessages((prev) => [...prev, data as Message]);
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, room.id]);

  // ─── Send message ───
  const handleSend = useCallback(async () => {
    const text = inputText.trim();
    if (!text || !user || sending) return;
    setSending(true);
    setInputText('');
    await supabase.from('messages').insert({
      room_id: room.id,
      user_id: user.id,
      content: text,
      type: 'text',
    });
    setSending(false);
  }, [inputText, user, room.id, sending]);

  const handleToggleMute = useCallback(() => setIsMuted((v) => !v), []);

  const isOwnMessage = useCallback(
    (msg: Message) => msg.user_id === user?.id,
    [user]
  );

  // ─── Render chat message ───
  const renderMessage = useCallback(({ item }: { item: Message }) => {
    const isOwn = isOwnMessage(item);
    const codename = item.profile?.codename ?? 'Anonymous';
    const color = item.profile?.avatar_color ?? theme.accent;
    const time = new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (item.type === 'system') {
      return (
        <View style={styles.systemMsg}>
          <Text style={[styles.systemMsgText, { color: theme.textSecondary }]}>{item.content}</Text>
        </View>
      );
    }

    return (
      <View style={[styles.msgRow, isOwn ? styles.msgRowOwn : styles.msgRowOther]}>
        {!isOwn && (
          <View style={[styles.msgAvatar, { backgroundColor: color }]}>
            <Text style={styles.msgAvatarText}>{codename.slice(0, 2).toUpperCase()}</Text>
          </View>
        )}
        <View style={[styles.msgBubbleWrapper, isOwn ? styles.msgBubbleWrapperOwn : styles.msgBubbleWrapperOther]}>
          {!isOwn && (
            <Text style={[styles.msgSender, { color }]}>{codename}</Text>
          )}
          <View style={[
            styles.msgBubble,
            isOwn
              ? { backgroundColor: theme.messageSelf }
              : { backgroundColor: theme.messageOther, borderColor: theme.border, borderWidth: 1 },
          ]}>
            <Text style={[styles.msgText, { color: isOwn ? theme.messageSelfText : theme.messageOtherText }]}>
              {item.content}
            </Text>
          </View>
          <Text style={[styles.msgTime, { color: theme.textSecondary }]}>{time}</Text>
        </View>
      </View>
    );
  }, [isOwnMessage, theme]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor: theme.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* ── Header ── */}
        <View style={[styles.header, { borderBottomColor: theme.border }]}>
          <View style={styles.headerLeft}>
            <View style={[styles.liveIndicator, { backgroundColor: theme.voiceActive }]} />
            <Text style={[styles.roomName, { color: theme.text }]}>{room.name}</Text>
          </View>
          <Pressable
            id="voice-room-close-button"
            onPress={onClose}
            style={[styles.closeButton, { backgroundColor: theme.backgroundElement }]}
            accessibilityLabel="Leave voice room"
          >
            <SymbolView
              name={{ ios: 'xmark', android: 'close', web: 'close' }}
              size={16}
              tintColor={theme.text}
            />
          </Pressable>
        </View>

        {/* ── Tab bar ── */}
        <View style={[styles.tabBar, { borderBottomColor: theme.border, backgroundColor: theme.card }]}>
          <Pressable
            id="voice-tab-button"
            style={[styles.tab, activeTab === 'voice' && { borderBottomColor: theme.accent, borderBottomWidth: 2 }]}
            onPress={() => setActiveTab('voice')}
          >
            <SymbolView
              name={{ ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' }}
              size={16}
              tintColor={activeTab === 'voice' ? theme.accent : theme.textSecondary}
            />
            <Text style={[styles.tabLabel, { color: activeTab === 'voice' ? theme.accent : theme.textSecondary }]}>
              Voice
            </Text>
          </Pressable>

          <Pressable
            id="chat-tab-button"
            style={[styles.tab, activeTab === 'chat' && { borderBottomColor: theme.accent, borderBottomWidth: 2 }]}
            onPress={() => setActiveTab('chat')}
          >
            <SymbolView
              name={{ ios: 'bubble.left.and.bubble.right', android: 'chat', web: 'chat' }}
              size={16}
              tintColor={activeTab === 'chat' ? theme.accent : theme.textSecondary}
            />
            <Text style={[styles.tabLabel, { color: activeTab === 'chat' ? theme.accent : theme.textSecondary }]}>
              Chat
            </Text>
            {messages.length > 0 && activeTab !== 'chat' && (
              <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                <Text style={styles.badgeText}>{messages.length > 99 ? '99+' : messages.length}</Text>
              </View>
            )}
          </Pressable>
        </View>

        {/* ── Content ── */}
        <View style={styles.content}>
          {/* VOICE TAB */}
          {activeTab === 'voice' && (
            loading ? (
              <View style={styles.centered}>
                <ActivityIndicator size="large" color={theme.accent} />
                <Text style={[styles.loadingText, { color: theme.textSecondary }]}>Connecting...</Text>
              </View>
            ) : !livekitAvailable || !token ? (
              <View style={styles.centered}>
                <SymbolView
                  name={{ ios: 'waveform.slash', android: 'wifi_off', web: 'wifi_off' }}
                  size={48}
                  tintColor={theme.textSecondary}
                />
                <Text style={[styles.unavailableTitle, { color: theme.text }]}>
                  Voice Requires Dev Build
                </Text>
                <Text style={[styles.unavailableBody, { color: theme.textSecondary }]}>
                  Run{' '}
                  <Text style={{ color: theme.accent, fontWeight: '700' }}>npx expo run:android</Text>
                  {' '}or{' '}
                  <Text style={{ color: theme.accent, fontWeight: '700' }}>npx expo run:ios</Text>
                  {' '}to enable real-time voice.{'\n\n'}
                  <Text style={{ color: theme.accentLight }}>Text chat is available now</Text>
                  {' '}— tap the Chat tab above! 💬
                </Text>
                <Pressable
                  id="switch-to-chat-button"
                  onPress={() => setActiveTab('chat')}
                  style={[styles.switchToChatBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={styles.switchToChatText}>Open Chat Instead</Text>
                </Pressable>
              </View>
            ) : (
              <LiveKitVoiceRoom
                token={token}
                profile={profile}
                isMuted={isMuted}
                lk={LiveKitComponents!}
              />
            )
          )}

          {/* CHAT TAB */}
          {activeTab === 'chat' && (
            <View style={styles.chatContainer}>
              {messages.length === 0 ? (
                <View style={styles.centered}>
                  <SymbolView
                    name={{ ios: 'bubble.left', android: 'chat_bubble_outline', web: 'chat_bubble_outline' }}
                    size={36}
                    tintColor={theme.textSecondary}
                  />
                  <Text style={[styles.emptyChat, { color: theme.textSecondary }]}>
                    No messages yet.{'\n'}Be the first to say something!
                  </Text>
                </View>
              ) : (
                <FlatList
                  ref={flatListRef}
                  data={messages}
                  keyExtractor={(item) => item.id}
                  renderItem={renderMessage}
                  contentContainerStyle={styles.messagesList}
                  onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
                  showsVerticalScrollIndicator={false}
                />
              )}

              {/* Chat input */}
              <View style={[styles.chatInputRow, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
                <TextInput
                  id="voice-room-chat-input"
                  style={[styles.chatInput, { backgroundColor: theme.inputBackground, color: theme.text }]}
                  placeholder="Message this room..."
                  placeholderTextColor={theme.textSecondary}
                  value={inputText}
                  onChangeText={setInputText}
                  onSubmitEditing={handleSend}
                  returnKeyType="send"
                  multiline={false}
                  maxLength={500}
                />
                <Pressable
                  id="voice-room-chat-send"
                  onPress={handleSend}
                  disabled={!inputText.trim() || sending}
                  style={[
                    styles.sendBtn,
                    { backgroundColor: inputText.trim() ? theme.accent : theme.backgroundElement },
                  ]}
                >
                  {sending ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <SymbolView
                      name={{ ios: 'arrow.up', android: 'send', web: 'send' }}
                      size={18}
                      tintColor={inputText.trim() ? '#FFFFFF' : theme.textSecondary}
                    />
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* ── Voice Controls (only shown on voice tab) ── */}
        {activeTab === 'voice' && !loading && (
          <View style={[styles.controls, { borderTopColor: theme.border }]}>
            <Pressable
              id="voice-mute-toggle-button"
              onPress={handleToggleMute}
              style={[
                styles.controlButton,
                {
                  backgroundColor: isMuted ? theme.danger + '33' : theme.backgroundElement,
                  borderColor: isMuted ? theme.danger : theme.border,
                },
              ]}
              accessibilityLabel={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            >
              <SymbolView
                name={
                  isMuted
                    ? { ios: 'mic.slash.fill', android: 'mic_off', web: 'mic_off' }
                    : { ios: 'mic.fill', android: 'mic', web: 'mic' }
                }
                size={22}
                tintColor={isMuted ? theme.danger : theme.text}
              />
              <Text style={[styles.controlLabel, { color: isMuted ? theme.danger : theme.text }]}>
                {isMuted ? 'Muted' : 'Mic On'}
              </Text>
            </Pressable>

            <Pressable
              id="voice-leave-button"
              onPress={onClose}
              style={[styles.leaveButton, { backgroundColor: theme.danger }]}
              accessibilityLabel="Leave voice call"
            >
              <SymbolView
                name={{ ios: 'phone.down.fill', android: 'call_end', web: 'call_end' }}
                size={24}
                tintColor="#FFFFFF"
              />
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── LiveKit inner component ───
function LiveKitVoiceRoom({
  token, profile, isMuted, lk,
}: { token: string; profile: any; isMuted: boolean; lk: any }) {
  return (
    <lk.LiveKitRoom serverUrl={LIVEKIT_URL} token={token} audio connect>
      <ParticipantsGrid profile={profile} isMuted={isMuted} lk={lk} />
    </lk.LiveKitRoom>
  );
}

function ParticipantsGrid({ profile, isMuted, lk }: { profile: any; isMuted: boolean; lk: any }) {
  const theme = useTheme();
  const remoteParticipants: any[] = lk.useParticipants();
  const { localParticipant } = lk.useLocalParticipant();

  useEffect(() => {
    if (localParticipant) localParticipant.setMicrophoneEnabled(!isMuted);
  }, [isMuted, localParticipant]);

  const allParticipants: ParticipantDisplay[] = [
    ...(localParticipant ? [{
      identity: localParticipant.identity,
      codename: profile?.codename ?? 'You',
      avatarColor: profile?.avatar_color,
      isSpeaking: localParticipant.isSpeaking,
      isMuted,
      isLocal: true,
    }] : []),
    ...remoteParticipants.map((p: any) => ({
      identity: p.identity,
      codename: p.identity?.split('::')?.[0] ?? p.identity ?? 'Anonymous',
      isSpeaking: p.isSpeaking,
      isMuted: !p.isMicrophoneEnabled,
      isLocal: false,
    })),
  ];

  return (
    <ScrollView contentContainerStyle={styles.participantsGrid}>
      {allParticipants.map((p) => (
        <ParticipantTile
          key={p.identity}
          codename={p.codename}
          avatarColor={p.avatarColor}
          isSpeaking={p.isSpeaking}
          isMuted={p.isMuted}
          isLocal={p.isLocal}
        />
      ))}
      {allParticipants.length === 1 && (
        <Text style={[styles.waitingText, { color: theme.textSecondary }]}>
          Waiting for others to join...
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 20 : 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  liveIndicator: { width: 8, height: 8, borderRadius: 4 },
  roomName: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  closeButton: {
    width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center',
  },

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: 16,
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 12, position: 'relative',
  },
  tabLabel: { fontSize: 14, fontWeight: '600' },
  badge: {
    position: 'absolute', top: 8, right: 8,
    minWidth: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },

  content: { flex: 1 },

  // Voice states
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 32 },
  loadingText: { fontSize: 14, marginTop: 8 },
  unavailableTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  unavailableBody: { fontSize: 14, textAlign: 'center', lineHeight: 22 },
  switchToChatBtn: {
    marginTop: 8, paddingHorizontal: 24, paddingVertical: 12,
    borderRadius: 14,
  },
  switchToChatText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  participantsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 20,
    justifyContent: 'center', paddingVertical: 20,
  },
  waitingText: { width: '100%', textAlign: 'center', fontSize: 14, fontStyle: 'italic', marginTop: 20 },

  // Chat
  chatContainer: { flex: 1 },
  messagesList: { paddingHorizontal: 12, paddingVertical: 12, gap: 4 },
  emptyChat: { fontSize: 14, textAlign: 'center', lineHeight: 22 },
  msgRow: { flexDirection: 'row', marginVertical: 3, alignItems: 'flex-end' },
  msgRowOwn: { justifyContent: 'flex-end' },
  msgRowOther: { justifyContent: 'flex-start' },
  msgAvatar: {
    width: 30, height: 30, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center',
    marginRight: 8, marginBottom: 2,
  },
  msgAvatarText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  msgBubbleWrapper: { maxWidth: '75%' },
  msgBubbleWrapperOwn: { alignItems: 'flex-end' },
  msgBubbleWrapperOther: { alignItems: 'flex-start' },
  msgSender: { fontSize: 10, fontWeight: '700', marginBottom: 3, marginLeft: 2, textTransform: 'uppercase', letterSpacing: 0.3 },
  msgBubble: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  msgText: { fontSize: 14, lineHeight: 20 },
  msgTime: { fontSize: 10, marginTop: 3, marginHorizontal: 2 },
  systemMsg: { alignItems: 'center', marginVertical: 6 },
  systemMsgText: { fontSize: 12, fontStyle: 'italic' },

  // Chat input
  chatInputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    borderTopWidth: 1,
    paddingBottom: Platform.OS === 'ios' ? 28 : 10,
  },
  chatInput: {
    flex: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 15, maxHeight: 100,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21,
    alignItems: 'center', justifyContent: 'center',
  },

  // Voice controls
  controls: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 20, paddingVertical: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 20,
    borderTopWidth: 1, paddingHorizontal: 32,
  },
  controlButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14, borderRadius: 16, borderWidth: 1,
  },
  controlLabel: { fontSize: 14, fontWeight: '600' },
  leaveButton: {
    width: 64, height: 56, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
  },
});
