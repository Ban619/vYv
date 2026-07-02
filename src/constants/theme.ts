import "@/global.css";

import { Platform } from "react-native";

export const Colors = {
  light: {
    text: "#0F0F14",
    background: "#F5F5FA",
    backgroundElement: "#EAEAF2",
    backgroundSelected: "#D8D8E8",
    textSecondary: "#60646C",
    // Chat specific
    messageSelf: "#7C3AED",
    messageSelfText: "#FFFFFF",
    messageOther: "#EAEAF2",
    messageOtherText: "#0F0F14",
    inputBackground: "#EAEAF2",
    accent: "#7C3AED",
    accentLight: "#A78BFA",
    danger: "#EF4444",
    success: "#10B981",
    warning: "#F59E0B",
    voiceActive: "#10B981",
    tabBar: "#FFFFFF",
    border: "#E2E2EE",
    card: "#FFFFFF",
  },
  dark: {
    text: "#F0F0FF",
    background: "#0A0A12",
    backgroundElement: "#14141E",
    backgroundSelected: "#1E1E2E",
    textSecondary: "#8888AA",
    // Chat specific
    messageSelf: "#7C3AED",
    messageSelfText: "#FFFFFF",
    messageOther: "#1E1E2E",
    messageOtherText: "#F0F0FF",
    inputBackground: "#1A1A28",
    accent: "#8B5CF6",
    accentLight: "#A78BFA",
    danger: "#F87171",
    success: "#34D399",
    warning: "#FBBF24",
    voiceActive: "#34D399",
    tabBar: "#0F0F1A",
    border: "#2A2A3E",
    card: "#14141E",
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "var(--font-display)",
    serif: "var(--font-serif)",
    rounded: "var(--font-rounded)",
    mono: "var(--font-mono)",
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
