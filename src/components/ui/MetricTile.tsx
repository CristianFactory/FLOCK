import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface MetricTileProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  sublabel?: string;
}

export function MetricTile({ label, value, icon, sublabel }: MetricTileProps) {
  const { palette } = useFlockTheme();

  return (
    <View
      style={[
        styles.tile,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { backgroundColor: palette.primarySoft }]}>
          {icon}
        </View>
      </View>
      <Text style={[styles.value, { color: palette.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.label, { color: palette.textMuted }]} numberOfLines={2}>
        {label}
      </Text>
      {sublabel ? (
        <Text style={[styles.sublabel, { color: palette.accent }]} numberOfLines={1}>
          {sublabel}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 140,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md + 2,
    gap: SPACING.xs + 2,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACING.xs,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  value: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  label: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 17,
  },
  sublabel: {
    fontSize: 12,
    fontWeight: "600",
  },
});
