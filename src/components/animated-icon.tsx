import { StyleSheet, View } from "react-native";

export function AnimatedIcon() {
  return <View style={styles.icon} />;
}

export function AnimatedSplashOverlay() {
  return <View style={styles.overlay} />;
}

const styles = StyleSheet.create({
  icon: {
    width: 88,
    height: 88,
    borderRadius: 22,
    backgroundColor: "#208AEF",
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(32, 138, 239, 0.08)",
    pointerEvents: "none",
  },
});
