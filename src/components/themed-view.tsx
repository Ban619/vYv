import { Colors } from "@/constants/theme";
import type { ReactNode } from "react";
import { View, ViewStyle } from "react-native";

export type ThemedViewType = "default" | "backgroundElement";

interface ThemedViewProps {
  children: ReactNode;
  style?: ViewStyle | ViewStyle[];
  type?: ThemedViewType;
}

const viewStyles: Record<ThemedViewType, ViewStyle> = {
  default: {
    backgroundColor: Colors.light.background,
  },
  backgroundElement: {
    backgroundColor: Colors.light.backgroundElement,
  },
};

export function ThemedView({
  children,
  style,
  type = "default",
}: ThemedViewProps) {
  return <View style={[viewStyles[type], style]}>{children}</View>;
}
