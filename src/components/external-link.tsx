import type { ReactNode } from "react";
import { Linking, Pressable } from "react-native";

interface ExternalLinkProps {
  href: string;
  asChild?: boolean;
  children: ReactNode;
}

export function ExternalLink({ href, asChild, children }: ExternalLinkProps) {
  if (asChild) {
    return (
      <Pressable onPress={() => Linking.openURL(href)}>{children}</Pressable>
    );
  }

  return (
    <Pressable onPress={() => Linking.openURL(href)}>{children}</Pressable>
  );
}
