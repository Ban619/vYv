import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

interface HintRowProps {
  title: string;
  hint: ReactNode;
}

export function HintRow({ title, hint }: HintRowProps) {
  return (
    <ThemedView type="backgroundElement" style={styles.row}>
      <ThemedText type="bold">{title}</ThemedText>
      {hint}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  row: {
    padding: 16,
    borderRadius: 16,
    gap: 8,
  },
});
