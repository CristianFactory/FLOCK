import { FlaskConical } from "lucide-react-native";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { Badge } from "./Badge";

interface DemoBannerProps {
  badgeLabel: string;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}

export function DemoBanner({
  badgeLabel,
  title,
  body,
  actionLabel,
  onAction,
}: DemoBannerProps) {
  const { palette } = useFlockTheme();

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: palette.warningSoft,
          borderColor: palette.warning,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <FlaskConical size={16} color={palette.warning} />
          <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
        </View>
        <Badge label={badgeLabel} tone="warning" />
      </View>
      <Text style={[styles.body, { color: palette.textSecondary }]}>{body}</Text>
      <Pressable
        onPress={onAction}
        style={({ pressed }) => [
          styles.action,
          { backgroundColor: palette.surface, borderColor: palette.border },
          pressed && { opacity: 0.8 },
        ]}
      >
        <Text style={[styles.actionText, { color: palette.primary }]}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md + 2,
    gap: SPACING.sm,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs + 2,
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 1,
  },
  body: {
    fontSize: 13,
    lineHeight: 18,
  },
  action: {
    alignSelf: "flex-start",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    marginTop: 2,
  },
  actionText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
