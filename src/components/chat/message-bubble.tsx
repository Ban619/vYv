/**
 * Message bubble component for the chat screen.
 * Renders differently for own messages vs others.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { format, isToday, isYesterday } from 'date-fns';
import { Avatar } from '@/components/avatar';
import { useTheme } from '@/hooks/use-theme';
import type { Message } from '@/lib/supabase';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  showAvatar: boolean;
}

function formatMessageTime(dateStr: string): string {
  const date = new Date(dateStr);
  if (isToday(date)) return format(date, 'HH:mm');
  if (isYesterday(date)) return `Yesterday ${format(date, 'HH:mm')}`;
  return format(date, 'MMM d, HH:mm');
}

export function MessageBubble({ message, isOwn, showAvatar }: MessageBubbleProps) {
  const theme = useTheme();
  const codename = message.profile?.codename ?? 'Anonymous';
  const avatarColor = message.profile?.avatar_color;
  const time = formatMessageTime(message.created_at);

  if (message.type === 'system') {
    return (
      <View style={styles.systemContainer}>
        <Text style={[styles.systemText, { color: theme.textSecondary }]}>
          {message.content}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.row, isOwn ? styles.rowOwn : styles.rowOther]}>
      {!isOwn && (
        <View style={styles.avatarWrapper}>
          {showAvatar ? (
            <Avatar codename={codename} size={32} color={avatarColor} />
          ) : (
            <View style={{ width: 32 }} />
          )}
        </View>
      )}

      <View style={[styles.bubbleWrapper, isOwn ? styles.bubbleWrapperOwn : styles.bubbleWrapperOther]}>
        {!isOwn && showAvatar && (
          <Text style={[styles.senderName, { color: avatarColor ?? theme.accent }]}>
            {codename}
          </Text>
        )}
        <View
          style={[
            styles.bubble,
            isOwn
              ? [styles.bubbleOwn, { backgroundColor: theme.messageSelf }]
              : [styles.bubbleOther, { backgroundColor: theme.messageOther, borderColor: theme.border }],
          ]}
        >
          <Text
            style={[
              styles.messageText,
              { color: isOwn ? theme.messageSelfText : theme.messageOtherText },
            ]}
          >
            {message.content}
          </Text>
        </View>
        <Text style={[styles.timestamp, { color: theme.textSecondary }]}>{time}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginVertical: 2,
    paddingHorizontal: 12,
    alignItems: 'flex-end',
  },
  rowOwn: {
    justifyContent: 'flex-end',
  },
  rowOther: {
    justifyContent: 'flex-start',
  },
  avatarWrapper: {
    marginRight: 8,
    marginBottom: 2,
  },
  bubbleWrapper: {
    maxWidth: '75%',
  },
  bubbleWrapperOwn: {
    alignItems: 'flex-end',
  },
  bubbleWrapperOther: {
    alignItems: 'flex-start',
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleOwn: {
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    borderBottomLeftRadius: 4,
    borderWidth: 1,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '400',
  },
  senderName: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 3,
    marginLeft: 2,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  timestamp: {
    fontSize: 10,
    marginTop: 3,
    marginHorizontal: 2,
  },
  systemContainer: {
    alignItems: 'center',
    marginVertical: 8,
    paddingHorizontal: 16,
  },
  systemText: {
    fontSize: 12,
    fontStyle: 'italic',
  },
});
