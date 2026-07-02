/**
 * App tabs — 4 tabs: Rooms (chat), Calls (voice), Quick (match), Profile
 * Emoji icons for cross-platform compatibility (SymbolView broken on web)
 */
import React from 'react';
import type { ColorValue } from 'react-native';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';

function TabIcon({
  emoji,
  focused,
  color,
}: {
  emoji: string;
  focused: boolean;
  color: ColorValue;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.iconWrapper, focused && { backgroundColor: theme.accent + '22' }]}>
      <Text style={{ fontSize: 19, color: color as string }}>{emoji}</Text>
    </View>
  );
}

export default function AppTabs() {
  const theme = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.tabBar,
          borderTopColor: theme.border,
          borderTopWidth: 1,
          height: Platform.select({ ios: 82, android: 68, default: 60 }),
          paddingBottom: Platform.select({ ios: 24, android: 10, default: 6 }),
          paddingTop: 6,
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
        },
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          letterSpacing: 0.2,
          marginTop: 1,
        },
      }}
    >
      {/* Tab 1: Text Chat Rooms */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Rooms',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon emoji="💬" focused={focused} color={color} />
          ),
        }}
      />

      {/* Tab 2: Voice Call Rooms */}
      <Tabs.Screen
        name="calls"
        options={{
          title: 'Calls',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon emoji="🎙️" focused={focused} color={color} />
          ),
        }}
      />

      {/* Tab 3: Quick Match */}
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Quick',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon emoji="⚡" focused={focused} color={color} />
          ),
        }}
      />

      {/* Tab 4: Profile */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon emoji="👤" focused={focused} color={color} />
          ),
        }}
      />

      {/* Hidden — accessible via router push only */}
      <Tabs.Screen
        name="chat/[roomId]"
        options={{ href: null }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    width: 40,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
