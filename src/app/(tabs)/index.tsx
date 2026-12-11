import { useRouter } from "expo-router";
import {
  Bell,
  Bird,
  Calendar,
  Coins,
  Egg,
  HeartPulse,
  Home,
  Package,
  TrendingUp,
  WifiOff,
} from "lucide-react-native";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { DemoBanner } from "../../components/ui/DemoBanner";
import { MetricTile } from "../../components/ui/MetricTile";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { formatCents, formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export default function DashboardScreen() {
  const router = useRouter();
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { settings, summary, setDemoDataEnabled } = useFlockApp();

  const isDemo = summary?.isDemoData ?? settings.demoDataEnabled;
  const pricingText = `${settings.eggPricing.packSize} ${t.common.eggsUnit} = ${formatCents(
    settings.eggPricing.packPriceCents,
    locale
  )}`;

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.brandRow}>
            <Text style={[styles.brand, { color: palette.primary }]}>
              {settings.farmName?.trim()
                ? `${t.common.appName} · ${settings.farmName.trim()}`
                : t.common.appName}
            </Text>
            <View style={[styles.offlinePill, { backgroundColor: palette.accentSoft }]}>
              <WifiOff size={12} color={palette.success} />
              <Text style={[styles.offlineText, { color: palette.success }]}>
                {t.common.offlineBadge}
              </Text>
            </View>
          </View>
          <Text style={[styles.greeting, { color: palette.text }]}>{t.dashboard.greeting}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {t.dashboard.subtitle}
          </Text>
        </View>
      </View>

      {/* Demo data banner or empty-state notice */}
      {isDemo ? (
        <DemoBanner
          badgeLabel={t.common.demoBadge}
          title={t.dashboard.demoBannerTitle}
          body={t.dashboard.demoBannerBody}
          actionLabel={t.dashboard.demoBannerAction}
          onAction={() => router.push("/(tabs)/settings")}
        />
      ) : (
        <Card variant="muted">
          <View style={styles.emptyCard}>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {t.dashboard.emptyTitle}
            </Text>
            <Text style={[styles.emptyBody, { color: palette.textSecondary }]}>
              {t.dashboard.emptyBody}
            </Text>
            <Pressable
              onPress={() => setDemoDataEnabled(true)}
              style={({ pressed }) => [
                styles.emptyButton,
                { backgroundColor: palette.primary },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={[styles.emptyButtonText, { color: palette.onPrimary }]}>
                {t.dashboard.emptyAction}
              </Text>
            </Pressable>
          </View>
        </Card>
      )}

      {/* General KPIs */}
      <View style={styles.section}>
        <SectionHeader
          title={t.dashboard.kpiSectionTitle}
          right={isDemo ? <Badge label={t.common.demoBadge} tone="warning" /> : undefined}
        />
        <View style={styles.grid}>
          <MetricTile
            label={t.dashboard.coopsLabel}
            value={String(summary?.activeCoopsCount ?? 0)}
            icon={<Home size={18} color={palette.primary} />}
          />
          <MetricTile
            label={t.dashboard.birdsLabel}
            value={String(summary?.totalBirdsCount ?? 0)}
            icon={<Bird size={18} color={palette.primary} />}
          />
        </View>
        <View style={styles.grid}>
          <MetricTile
            label={t.dashboard.eggsTodayLabel}
            value={String(summary?.eggsToday ?? 0)}
            icon={<Egg size={18} color={palette.primary} />}
          />
          <MetricTile
            label={t.dashboard.eggsWeekLabel}
            value={String(summary?.eggsLast7Days ?? 0)}
            sublabel={
              summary?.evolutionPercent !== null && summary?.evolutionPercent !== undefined
                ? `${summary.evolutionPercent >= 0 ? "+" : ""}${summary.evolutionPercent}% · ${t.dashboard.dailyAverageLabel}: ${summary.dailyAverage7d}`
                : `${t.dashboard.dailyAverageLabel}: ${summary?.dailyAverage7d ?? 0}`
            }
            icon={<TrendingUp size={18} color={palette.primary} />}
          />
        </View>
        <View style={styles.grid}>
          <MetricTile
            label={t.dashboard.availableEggsLabel}
            value={String(summary?.availableEggs ?? 0)}
            icon={<Package size={18} color={palette.primary} />}
          />
          <MetricTile
            label={t.dashboard.dailyAverageLabel}
            value={String(summary?.dailyAverage7d ?? 0)}
            icon={<Egg size={18} color={palette.accent} />}
          />
        </View>
      </View>

      {/* Health Alerts & Care */}
      <View style={styles.section}>
        <SectionHeader
          title={t.dashboard.healthSectionTitle}
          right={
            <Pressable
              onPress={() => router.push("/(tabs)/health")}
              style={[styles.healthLink, { backgroundColor: palette.primarySoft }]}
            >
              <Text style={[styles.healthLinkText, { color: palette.primary }]}>
                {t.dashboard.healthOpenModule}
              </Text>
            </Pressable>
          }
        />
        <Card>
          <View style={styles.econGrid}>
            <Pressable
              onPress={() => router.push("/(tabs)/health")}
              style={styles.econItem}
            >
              <Text style={[styles.econLabel, { color: palette.textMuted }]}>
                {t.dashboard.healthActiveIssues}
              </Text>
              <Text
                style={[
                  styles.econValue,
                  {
                    color:
                      (summary?.healthActiveIssuesCount ?? 0) > 0
                        ? palette.danger
                        : palette.text,
                  },
                ]}
              >
                {String(summary?.healthActiveIssuesCount ?? 0)}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push("/(tabs)/health")}
              style={styles.econItem}
            >
              <Text style={[styles.econLabel, { color: palette.textMuted }]}>
                {t.dashboard.healthActiveTreatments}
              </Text>
              <Text style={[styles.econValue, { color: palette.primary }]}>
                {String(summary?.healthActiveTreatmentsCount ?? 0)}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push("/(tabs)/health")}
              style={styles.econItem}
            >
              <Text style={[styles.econLabel, { color: palette.textMuted }]}>
                {t.dashboard.healthUpcomingPrevention}
              </Text>
              <Text style={[styles.econValue, { color: palette.accent }]}>
                {String(summary?.healthUpcomingPreventionCount ?? 0)}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push("/(tabs)/health")}
              style={styles.econItem}
            >
              <Text style={[styles.econLabel, { color: palette.textMuted }]}>
                {t.dashboard.healthKitAlerts}
              </Text>
              <Text
                style={[
                  styles.econValue,
                  {
                    color:
                      (summary?.healthKitAlertsCount ?? 0) > 0
                        ? palette.warning
                        : palette.text,
                  },
                ]}
              >
                {String(summary?.healthKitAlertsCount ?? 0)}
              </Text>
            </Pressable>
          </View>

          {summary && summary.healthAlertItems.length > 0 ? (
            <>
              <View style={[styles.divider, { backgroundColor: palette.border }]} />
              <View style={styles.list}>
                {summary.healthAlertItems.map((alert, idx) => (
                  <Pressable
                    key={alert.id}
                    onPress={() => router.push("/(tabs)/health")}
                    style={[
                      styles.listRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}
                  >
                    <View style={styles.listLeft}>
                      <HeartPulse size={15} color={palette.danger} />
                      <Text style={[styles.listTitle, { color: palette.text }]} numberOfLines={1}>
                        {alert.title}
                      </Text>
                    </View>
                    <Text style={[styles.listSub, { color: palette.textMuted }]}>
                      {formatDateShort(alert.nextDueAt ?? alert.recordedAt, locale)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
        </Card>
      </View>

      {/* Economic Summary */}
      <View style={styles.section}>
        <SectionHeader
          title={t.dashboard.economySectionTitle}
          right={isDemo ? <Badge label={t.common.demoBadge} tone="warning" /> : undefined}
        />
        <Card>
          <View style={styles.econGrid}>
            <View style={styles.econItem}>
              <Text style={[styles.econLabel, { color: palette.textMuted }]}>
                {t.dashboard.monthlyIncomeLabel}
              </Text>
              <Text style={[styles.econValue, { color: palette.success }]}>
                {formatCents(summary?.monthlyIncomeCents ?? 0, locale)}
              </Text>
            </View>
            <View style={styles.econItem}>
              <Text style={[styles.econLabel, { color: palette.textMuted }]}>
                {t.dashboard.monthlyExpensesLabel}
              </Text>
              <Text style={[styles.econValue, { color: palette.text }]}>
                {formatCents(summary?.monthlyExpensesCents ?? 0, locale)}
              </Text>
            </View>
            <View style={styles.econItem}>
              <Text style={[styles.econLabel, { color: palette.textMuted }]}>
                {t.dashboard.pendingOrdersLabel}
              </Text>
              <Text style={[styles.econValue, { color: palette.text }]}>
                {String(summary?.pendingOrdersCount ?? 0)}
              </Text>
            </View>
            <View style={styles.econItem}>
              <Text style={[styles.econLabel, { color: palette.textMuted }]}>
                {t.dashboard.pendingReceivablesLabel}
              </Text>
              <Text style={[styles.econValue, { color: palette.warning }]}>
                {formatCents(summary?.pendingReceivablesCents ?? 0, locale)}
              </Text>
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          <View style={styles.pricingRow}>
            <View style={styles.pricingLabelRow}>
              <Coins size={15} color={palette.primary} />
              <Text style={[styles.pricingLabel, { color: palette.textSecondary }]}>
                {t.dashboard.basePriceLabel}
              </Text>
            </View>
            <Text style={[styles.pricingValue, { color: palette.primary }]}>{pricingText}</Text>
          </View>
        </Card>
      </View>

      {/* Recent Collections */}
      <View style={styles.section}>
        <SectionHeader title={t.dashboard.recentCollectionsTitle} />
        <Card>
          {summary && summary.recentCollections.length > 0 ? (
            <View style={styles.list}>
              {summary.recentCollections.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.listRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                  ]}
                >
                  <View style={styles.listLeft}>
                    <Calendar size={15} color={palette.textMuted} />
                    <Text style={[styles.listTitle, { color: palette.text }]}>
                      {formatDateShort(item.collectedAt, locale)}
                    </Text>
                  </View>
                  <View style={styles.listRight}>
                    <Text style={[styles.listMetric, { color: palette.primary }]}>
                      {item.quantity} {t.common.eggsUnit}
                    </Text>
                    {item.brokenCount > 0 || item.dirtyCount > 0 ? (
                      <Text style={[styles.listSub, { color: palette.textMuted }]}>
                        {item.brokenCount > 0
                          ? `${item.brokenCount} ${t.dashboard.brokenShort}`
                          : ""}
                        {item.brokenCount > 0 && item.dirtyCount > 0 ? " · " : ""}
                        {item.dirtyCount > 0
                          ? `${item.dirtyCount} ${t.dashboard.dirtyShort}`
                          : ""}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.emptyListText, { color: palette.textMuted }]}>
              {t.dashboard.noCollections}
            </Text>
          )}
        </Card>
      </View>

      {/* Upcoming Reminders */}
      <View style={styles.section}>
        <SectionHeader title={t.dashboard.upcomingRemindersTitle} />
        <Card>
          {summary && summary.upcomingReminders.length > 0 ? (
            <View style={styles.list}>
              {summary.upcomingReminders.map((rem, idx) => (
                <View
                  key={rem.id}
                  style={[
                    styles.listRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                  ]}
                >
                  <View style={styles.listLeft}>
                    <Bell size={15} color={palette.accent} />
                    <Text style={[styles.listTitle, { color: palette.text }]} numberOfLines={1}>
                      {rem.title}
                    </Text>
                  </View>
                  <Text style={[styles.listSub, { color: palette.textMuted }]}>
                    {formatDateShort(rem.dueAt, locale)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.emptyListText, { color: palette.textMuted }]}>
              {t.dashboard.noReminders}
            </Text>
          )}
        </Card>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingTop: SPACING.xs,
  },
  headerLeft: {
    flex: 1,
    gap: 2,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  brand: {
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.8,
  },
  offlinePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  offlineText: {
    fontSize: 11,
    fontWeight: "700",
  },
  greeting: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
  },
  emptyCard: {
    gap: SPACING.sm,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  emptyButton: {
    alignSelf: "flex-start",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    marginTop: SPACING.xs,
  },
  emptyButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
  section: {
    gap: SPACING.sm,
  },
  grid: {
    flexDirection: "row",
    gap: SPACING.md,
  },
  econGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: SPACING.md,
    columnGap: SPACING.lg,
  },
  econItem: {
    width: "45%",
    minWidth: 130,
    gap: 2,
  },
  econLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  econValue: {
    fontSize: 19,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  divider: {
    height: 1,
    marginVertical: SPACING.md,
  },
  pricingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  pricingLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs + 2,
  },
  pricingLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  pricingValue: {
    fontSize: 14,
    fontWeight: "700",
  },
  list: {
    gap: 0,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: SPACING.sm + 2,
    gap: SPACING.md,
  },
  listLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    flex: 1,
  },
  listTitle: {
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
  },
  listRight: {
    alignItems: "flex-end",
  },
  listMetric: {
    fontSize: 14,
    fontWeight: "700",
  },
  listSub: {
    fontSize: 12,
  },
  emptyListText: {
    fontSize: 13,
  },
  healthLink: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 1,
    borderRadius: RADIUS.full,
  },
  healthLinkText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
