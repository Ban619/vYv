import { StyleSheet, Text, View } from "react-native";

export function WebBadge() {
  return (
    <View style={styles.badge}>
      <Text style={styles.text}>Web</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#208AEF",
    alignSelf: "center",
  },
  text: {
    color: "#fff",
    fontWeight: "700",
  },
});
