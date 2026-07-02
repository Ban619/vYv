/**
 * Voice participant tile shown in the voice room overlay.
 * Includes animated speaking ring when participant is speaking.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/avatar';
import { useTheme } from '@/hooks/use-theme';
import { SymbolView } from 'expo-symbols';

interface ParticipantTileProps {
  codename: string;
  avatarColor?: string;
  isSpeaking?: boolean;
  isMuted?: boolean;
  isLocal?: boolean;
}

export function ParticipantTile({
  codename,
  avatarColor,
  isSpeaking = false,
  isMuted = false,
  isLocal = false,
}: ParticipantTileProps) {
  const theme = useTheme();
  // eslint-disable-next-line react-hooks/refs
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isSpeaking) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.12, duration: 400, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        ])
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 400, useNativeDriver: false }),
          Animated.timing(glowAnim, { toValue: 0, duration: 400, useNativeDriver: false }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      glowAnim.stopAnimation();
      Animated.timing(pulseAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      Animated.timing(glowAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start();
    }
  // Animated values from useAnimatedValue are stable — intentionally omitted
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSpeaking]);

  // eslint-disable-next-line react-hooks/refs
  const borderColor = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['transparent', theme.voiceActive],
  });

  const displayName = codename.split('#')[0] + (isLocal ? ' (You)' : '');

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.avatarRing,
          {
            transform: [{ scale: pulseAnim }],
            borderColor: isSpeaking ? borderColor : 'transparent',
          },
        ]}
      >
        <Avatar codename={codename} size={56} color={avatarColor} />
      </Animated.View>

      {/* Mute indicator */}
      {isMuted && (
        <View style={[styles.muteBadge, { backgroundColor: theme.danger }]}>
          <SymbolView
            name={{ ios: 'mic.slash.fill', android: 'mic_off', web: 'mic_off' }}
            size={10}
            tintColor="#FFFFFF"
          />
        </View>
      )}

      <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
        {displayName}
      </Text>

      {isSpeaking && (
        <Text style={[styles.speakingLabel, { color: theme.voiceActive }]}>speaking</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: 90,
    gap: 6,
  },
  avatarRing: {
    borderRadius: 36,
    borderWidth: 3,
    padding: 2,
  },
  muteBadge: {
    position: 'absolute',
    top: 2,
    right: 10,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    maxWidth: 88,
  },
  speakingLabel: {
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
