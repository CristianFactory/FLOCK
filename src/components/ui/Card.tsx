import React from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface CardProps {
  children: React.ReactNode;
  variant?: "default" | "muted" | "accent";
  style?: ViewStyle;
}

export function Card({ children, variant = "default", style }: CardProps) {
  const { palette } = useFlockTheme();

  const backgroundColor =
    variant === "muted"
      ? palette.surfaceMuted
      : variant === "accent"
        ? palette.primarySoft
        : palette.surface;

  const borderColor = variant === "accent" ? palette.accent : palette.border;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor,
          borderColor,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
  },
});
