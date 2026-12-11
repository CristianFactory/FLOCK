import {
  BarChart3,
  Bell,
  Bird,
  ClipboardList,
  Egg,
  HeartPulse,
  Home,
  LayoutDashboard,
  Receipt,
  Settings,
  ShoppingBag,
  Wheat,
} from "lucide-react-native";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { useTranslation } from "../../i18n/I18nProvider";
import type { TranslationDictionary } from "../../i18n/types";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

type ModuleKey = keyof TranslationDictionary["modules"]["items"];

interface ModuleDefinition {
  key: ModuleKey;
  activeInPhase1: boolean;
  renderIcon: (color: string) => React.ReactNode;
}

const MODULE_DEFINITIONS: ModuleDefinition[] = [
  {
    key: "dashboard",
    activeInPhase1: true,
    renderIcon: (c) => <LayoutDashboard size={18} color={c} />,
  },
  {
    key: "settings",
    activeInPhase1: true,
    renderIcon: (c) => <Settings size={18} color={c} />,
  },
  {
    key: "coops",
    activeInPhase1: true,
    renderIcon: (c) => <Home size={18} color={c} />,
  },
  {
    key: "hens",
    activeInPhase1: true,
    renderIcon: (c) => <Bird size={18} color={c} />,
  },
  {
    key: "eggs",
    activeInPhase1: true,
    renderIcon: (c) => <Egg size={18} color={c} />,
  },
  {
    key: "health",
    activeInPhase1: true,
    renderIcon: (c) => <HeartPulse size={18} color={c} />,
  },
  {
    key: "feed",
    activeInPhase1: true,
    renderIcon: (c) => <Wheat size={18} color={c} />,
  },
  {
    key: "sales",
    activeInPhase1: true,
    renderIcon: (c) => <ShoppingBag size={18} color={c} />,
  },
  {
    key: "expenses",
    activeInPhase1: true,
    renderIcon: (c) => <Receipt size={18} color={c} />,
  },
  {
    key: "orders",
    activeInPhase1: true,
    renderIcon: (c) => <ClipboardList size={18} color={c} />,
  },
  {
    key: "stats",
    activeInPhase1: true,
    renderIcon: (c) => <BarChart3 size={18} color={c} />,
  },
  {
    key: "reminders",
    activeInPhase1: true,
    renderIcon: (c) => <Bell size={18} color={c} />,
  },
];

export default function ModulesScreen() {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const activeModules = MODULE_DEFINITIONS.filter((m) => m.activeInPhase1);
  const plannedModules = MODULE_DEFINITIONS.filter((m) => !m.activeInPhase1);

  const renderModuleCard = (mod: ModuleDefinition) => {
    const copy = t.modules.items[mod.key];
    return (
      <Card key={mod.key} variant={mod.activeInPhase1 ? "default" : "muted"}>
        <View style={styles.cardRow}>
          <View
            style={[
              styles.iconBox,
              {
                backgroundColor: mod.activeInPhase1
                  ? palette.primarySoft
                  : palette.surface,
              },
            ]}
          >
            {mod.renderIcon(mod.activeInPhase1 ? palette.primary : palette.textMuted)}
          </View>
          <View style={styles.cardContent}>
            <View style={styles.cardTop}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{copy.title}</Text>
              <Badge
                label={
                  mod.activeInPhase1 ? t.common.phase1Badge : t.common.plannedBadge
                }
                tone={mod.activeInPhase1 ? "accent" : "neutral"}
              />
            </View>
            <Text style={[styles.cardDesc, { color: palette.textSecondary }]}>
              {copy.description}
            </Text>
          </View>
        </View>
      </Card>
    );
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>{t.modules.title}</Text>
        <Text style={[styles.subtitle, { color: palette.textMuted }]}>
          {t.modules.subtitle}
        </Text>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t.modules.activeSection} />
        <View style={styles.list}>{activeModules.map(renderModuleCard)}</View>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t.modules.roadmapSection} />
        <View style={styles.list}>{plannedModules.map(renderModuleCard)}</View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 4,
    paddingTop: SPACING.xs,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  section: {
    gap: SPACING.sm,
  },
  list: {
    gap: SPACING.sm + 2,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.md,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  cardContent: {
    flex: 1,
    gap: 4,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    flexShrink: 1,
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
});
