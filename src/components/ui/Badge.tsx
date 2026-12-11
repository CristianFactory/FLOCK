import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export type BadgeTone = "primary" | "accent" | "warning" | "neutral" | "danger";

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
}

export function Badge({ label, tone = "neutral" }: BadgeProps) {
  const { palette } = useFlockTheme();

  const toneStyles: Record<BadgeTone, { bg: string; fg: string }> = {
    primary: { bg: palette.primarySoft, fg: palette.primary },
    accent: { bg: palette.accentSoft, fg: palette.success },
    warning: { bg: palette.warningSoft, fg: palette.warning },
    neutral: { bg: palette.surfaceMuted, fg: palette.textSecondary },
    danger: { bg: palette.dangerSoft, fg: palette.danger },
  };

  const { bg, fg } = toneStyles[tone];

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
    alignSelf: "flex-start",
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
});
