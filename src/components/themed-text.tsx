import { Colors } from "@/constants/theme";
import type { ReactNode } from "react";
import { Text, TextStyle } from "react-native";

export type ThemedTextType =
  | "title"
  | "subtitle"
  | "small"
  | "smallBold"
  | "code"
  | "link"
  | "linkPrimary"
  | "bold";

interface ThemedTextProps {
  children: ReactNode;
  type?: ThemedTextType;
  style?: TextStyle | TextStyle[];
  themeColor?: keyof typeof Colors.light;
}

const textStyles: Record<ThemedTextType, TextStyle> = {
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: Colors.light.text,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.light.text,
  },
  small: {
    fontSize: 14,
    color: Colors.light.textSecondary,
  },
  smallBold: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.light.textSecondary,
  },
  code: {
    fontSize: 14,
    fontFamily: "monospace",
    color: Colors.light.text,
  },
  link: {
    fontSize: 14,
    color: "#208AEF",
  },
  linkPrimary: {
    fontSize: 16,
    color: "#208AEF",
    fontWeight: "700",
  },
  bold: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.light.text,
  },
};

export function ThemedText({
  children,
  type = "small",
  style,
  themeColor,
}: ThemedTextProps) {
  return (
    <Text
      style={[
        textStyles[type],
        themeColor ? { color: Colors.light[themeColor] } : undefined,
        style,
      ]}
    >
      {children}
    </Text>
  );
}
