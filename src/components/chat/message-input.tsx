/**
 * Message input bar with animated send button.
 */
import React, { useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  Platform,
  type TextInputProps,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useTheme } from '@/hooks/use-theme';

interface MessageInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function MessageInput({ onSend, disabled, placeholder = 'Message...' }: MessageInputProps) {
  const theme = useTheme();
  const [text, setText] = useState('');
  // eslint-disable-next-line react-hooks/refs
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const hasText = text.trim().length > 0;

  const handleSend = () => {
    if (!hasText || disabled) return;
    onSend(text.trim());
    setText('');
  };

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.9,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true,
    }).start();
  };

  const inputProps: TextInputProps = {
    value: text,
    onChangeText: setText,
    placeholder,
    placeholderTextColor: theme.textSecondary,
    multiline: true,
    maxLength: 2000,
    returnKeyType: 'default',
    style: [
      styles.input,
      {
        color: theme.text,
        backgroundColor: theme.inputBackground,
        borderColor: theme.border,
      },
    ],
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.tabBar, borderTopColor: theme.border }]}>
      <View style={styles.inputRow}>
        <TextInput {...inputProps} />
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          <Pressable
            id="send-message-button"
            onPress={handleSend}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={!hasText || disabled}
            style={[
              styles.sendButton,
              {
                backgroundColor: hasText ? theme.accent : theme.backgroundElement,
              },
            ]}
            accessibilityLabel="Send message"
          >
            <SymbolView
              name={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }}
              size={18}
              tintColor={hasText ? '#FFFFFF' : theme.textSecondary}
            />
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    flex: 1,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 15,
    lineHeight: 20,
    maxHeight: 120,
    borderWidth: 1,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
