/**
 * Avatar component - colored circle with initials from a codename.
 */
import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { getInitials, getCodenameColor } from '@/utils/codename';

interface AvatarProps {
  codename: string;
  size?: number;
  color?: string;
  style?: ViewStyle;
}

export function Avatar({ codename, size = 36, color, style }: AvatarProps) {
  const avatarColor = color ?? getCodenameColor(codename);
  const initials = getInitials(codename);
  const fontSize = size * 0.38;

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: avatarColor,
        },
        style,
      ]}
    >
      <Text style={[styles.initials, { fontSize }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
