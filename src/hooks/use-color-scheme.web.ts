import { useColorScheme as useRNColorScheme } from "react-native";

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  const hasHydrated = typeof window !== "undefined";
  const colorScheme = useRNColorScheme();

  return hasHydrated ? colorScheme : "light";
}
