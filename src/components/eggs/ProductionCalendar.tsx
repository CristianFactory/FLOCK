import { ChevronLeft, ChevronRight } from "lucide-react-native";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { EggCollection, SupportedLocale } from "../../core/models";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface ProductionCalendarProps {
  year: number;
  monthIndex: number; // 0..11
  selectedDate: string;
  collections: EggCollection[];
  locale: SupportedLocale;
  onSelectDate: (isoDate: string) => void;
  onChangeMonth: (delta: number) => void;
}

const LOCALE_MAP: Record<SupportedLocale, string> = {
  es: "es-ES",
  fr: "fr-FR",
  en: "en-IE",
  eu: "eu-ES",
};

export function ProductionCalendar({
  year,
  monthIndex,
  selectedDate,
  collections,
  locale,
  onSelectDate,
  onChangeMonth,
}: ProductionCalendarProps) {
  const { palette } = useFlockTheme();

  const dailyTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of collections) {
      if (!c.deletedAt) {
        map.set(c.collectedAt, (map.get(c.collectedAt) ?? 0) + c.quantity);
      }
    }
    return map;
  }, [collections]);

  const monthTitle = useMemo(() => {
    const d = new Date(year, monthIndex, 1);
    try {
      return new Intl.DateTimeFormat(LOCALE_MAP[locale], {
        month: "long",
        year: "numeric",
      }).format(d);
    } catch {
      return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    }
  }, [year, monthIndex, locale]);

  const cells = useMemo(() => {
    const firstDay = new Date(year, monthIndex, 1);
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    // Monday-first offset (0 = Mon .. 6 = Sun)
    const offset = (firstDay.getDay() + 6) % 7;
    const result: (null | { day: number; iso: string; total: number })[] = [];

    for (let i = 0; i < offset; i++) {
      result.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      result.push({ day: d, iso, total: dailyTotals.get(iso) ?? 0 });
    }
    return result;
  }, [year, monthIndex, dailyTotals]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={() => onChangeMonth(-1)}
          style={[styles.navBtn, { backgroundColor: palette.surfaceMuted }]}
        >
          <ChevronLeft size={18} color={palette.text} />
        </Pressable>
        <Text style={[styles.monthTitle, { color: palette.text }]}>{monthTitle}</Text>
        <Pressable
          onPress={() => onChangeMonth(1)}
          style={[styles.navBtn, { backgroundColor: palette.surfaceMuted }]}
        >
          <ChevronRight size={18} color={palette.text} />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {cells.map((cell, idx) => {
          if (!cell) {
            return <View key={`empty-${idx}`} style={styles.cell} />;
          }
          const isSelected = cell.iso === selectedDate;
          const hasEggs = cell.total > 0;
          return (
            <Pressable
              key={cell.iso}
              onPress={() => onSelectDate(cell.iso)}
              style={[
                styles.cell,
                styles.dayCell,
                {
                  backgroundColor: isSelected
                    ? palette.primary
                    : hasEggs
                      ? palette.primarySoft
                      : palette.surfaceMuted,
                  borderColor: isSelected ? palette.primary : palette.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.dayNum,
                  { color: isSelected ? palette.onPrimary : palette.text },
                ]}
              >
                {cell.day}
              </Text>
              <Text
                style={[
                  styles.dayTotal,
                  {
                    color: isSelected
                      ? palette.onPrimary
                      : hasEggs
                        ? palette.primary
                        : palette.textMuted,
                  },
                ]}
              >
                {hasEggs ? cell.total : "·"}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.full,
    alignItems: "center",
    justifyContent: "center",
  },
  monthTitle: {
    fontSize: 16,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  cell: {
    width: "13.3%",
    aspectRatio: 0.95,
  },
  dayCell: {
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
  },
  dayNum: {
    fontSize: 11,
    fontWeight: "600",
  },
  dayTotal: {
    fontSize: 12,
    fontWeight: "800",
  },
});
