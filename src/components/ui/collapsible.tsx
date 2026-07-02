import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

interface CollapsibleProps {
  title: string;
  children: ReactNode;
}

export function Collapsible({ title, children }: CollapsibleProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
    padding: 16,
    borderRadius: 16,
    backgroundColor: "#F0F0F3",
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
  },
  content: {
    paddingTop: 8,
  },
});
