import { useFocusEffect } from "expo-router";
import {
  BarChart3,
  Coins,
  Egg,
  FileSearch,
  Receipt,
  TrendingUp,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { MetricTile } from "../../components/ui/MetricTile";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import {
  computeFlockStats,
  type StatsPeriod,
} from "../../core/analytics/statsEngine";
import { economyRepository } from "../../core/database/economyRepository";
import { eggRepository } from "../../core/database/eggRepository";
import { flockRepository } from "../../core/database/flockRepository";
import type {
  Buyer,
  Coop,
  EggCollection,
  Expense,
  FlockGroup,
  Hen,
  Sale,
} from "../../core/models";
import { formatCents, formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

type StatsSegment = "production" | "economy" | "profitability";
type SourceKind = "collections" | "sales" | "expenses";

const PERIODS: StatsPeriod[] = ["7d", "30d", "month", "year", "all"];

export default function StatsScreen() {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();

  const [segment, setSegment] = useState<StatsSegment>("production");
  const [period, setPeriod] = useState<StatsPeriod>("30d");
  const [coopId, setCoopId] = useState<string>("all");
  const [groupId, setGroupId] = useState<string>("all");

  const [collections, setCollections] = useState<EggCollection[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [coops, setCoops] = useState<Coop[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);
  const [buyers, setBuyers] = useState<Buyer[]>([]);

  const [sourceModal, setSourceModal] = useState<SourceKind | null>(null);

  const loadData = useCallback(async () => {
    const [cList, sList, eList, coopList, gList, hList, bList] = await Promise.all([
      eggRepository.listCollections({ includeDemo: false }),
      economyRepository.listSales(),
      economyRepository.listExpenses(),
      flockRepository.listCoops(false),
      flockRepository.listGroups({ includeDemo: false }),
      flockRepository.listHens({ includeDemo: false }),
      economyRepository.listBuyers(),
    ]);
    setCollections(cList);
    setSales(sList);
    setExpenses(eList);
    setCoops(coopList);
    setGroups(gList);
    setHens(hList);
    setBuyers(bList);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const stats = useMemo(
    () =>
      computeFlockStats(
        { collections, sales, expenses, coops, groups, hens, buyers },
        { period, coopId, groupId }
      ),
    [collections, sales, expenses, coops, groups, hens, buyers, period, coopId, groupId]
  );

  const availableGroups = useMemo(
    () => (coopId === "all" ? groups : groups.filter((g) => g.coopId === coopId)),
    [groups, coopId]
  );

  const maxDaily = useMemo(
    () => Math.max(1, ...stats.dailySeries.map((d) => d.value)),
    [stats.dailySeries]
  );
  const maxMonthly = useMemo(
    () =>
      Math.max(
        1,
        ...stats.monthlySeries.flatMap((m) => [m.incomeCents, m.expensesCents])
      ),
    [stats.monthlySeries]
  );

  const formatDelta = (delta: number | null) =>
    delta === null ? undefined : `${delta >= 0 ? "+" : ""}${delta}% ${t.stats.vsPreviousPeriod}`;

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: palette.text }]}>{t.stats.title}</Text>
            <Badge label={t.stats.realDataBadge} tone="accent" />
          </View>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {t.stats.subtitle}
          </Text>
        </View>
      </View>

      {/* Period Filter */}
      <View style={styles.filterRow}>
        {PERIODS.map((p) => {
          const selected = p === period;
          return (
            <Pressable
              key={p}
              onPress={() => setPeriod(p)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: selected ? palette.primary : palette.surface,
                  borderColor: selected ? palette.primary : palette.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: selected ? palette.onPrimary : palette.textSecondary },
                ]}
              >
                {t.stats.periods[p]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Coop & Group Filter */}
      {coops.length > 0 ? (
        <View style={styles.filterRow}>
          <Pressable
            onPress={() => {
              setCoopId("all");
              setGroupId("all");
            }}
            style={[
              styles.filterChip,
              {
                backgroundColor: coopId === "all" ? palette.primarySoft : palette.surface,
                borderColor: coopId === "all" ? palette.primary : palette.border,
              },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                { color: coopId === "all" ? palette.primary : palette.textSecondary },
              ]}
            >
              {t.eggs.form.allCoops}
            </Text>
          </Pressable>
          {coops.map((c) => {
            const selected = coopId === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => {
                  setCoopId(c.id);
                  setGroupId("all");
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: selected ? palette.primarySoft : palette.surface,
                    borderColor: selected ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: selected ? palette.primary : palette.textSecondary },
                  ]}
                >
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {availableGroups.length > 0 && segment === "production" ? (
        <View style={styles.filterRow}>
          <Pressable
            onPress={() => setGroupId("all")}
            style={[
              styles.filterChip,
              {
                backgroundColor: groupId === "all" ? palette.accentSoft : palette.surface,
                borderColor: groupId === "all" ? palette.accent : palette.border,
              },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                { color: groupId === "all" ? palette.success : palette.textSecondary },
              ]}
            >
              {t.flock.groupsSegment}
            </Text>
          </Pressable>
          {availableGroups.map((g) => {
            const selected = groupId === g.id;
            return (
              <Pressable
                key={g.id}
                onPress={() => setGroupId(g.id)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: selected ? palette.accentSoft : palette.surface,
                    borderColor: selected ? palette.accent : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: selected ? palette.success : palette.textSecondary },
                  ]}
                >
                  {g.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Segments */}
      <SegmentedControl<StatsSegment>
        value={segment}
        onChange={setSegment}
        options={[
          { value: "production", label: t.stats.segments.production },
          { value: "economy", label: t.stats.segments.economy },
          { value: "profitability", label: t.stats.segments.profitability },
        ]}
      />

      {/* SEGMENT 1: PRODUCTION */}
      {segment === "production" ? (
        <>
          <View style={styles.grid}>
            <MetricTile
              label={t.common.eggsUnit}
              value={String(stats.eggsInPeriod)}
              sublabel={formatDelta(stats.eggsComparison.deltaPercent)}
              icon={<Egg size={18} color={palette.primary} />}
            />
            <MetricTile
              label={t.stats.dailyAverage}
              value={String(stats.dailyAverage)}
              sublabel={`${t.stats.monthlyAverage}: ${stats.monthlyAverageThisYear}`}
              icon={<TrendingUp size={18} color={palette.accent} />}
            />
          </View>

          <View style={styles.section}>
            <SectionHeader
              title={t.eggs.metrics.evolution}
              right={
                <Pressable
                  onPress={() => setSourceModal("collections")}
                  style={[styles.sourceBtn, { backgroundColor: palette.primarySoft }]}
                >
                  <FileSearch size={13} color={palette.primary} />
                  <Text style={[styles.sourceBtnText, { color: palette.primary }]}>
                    {t.stats.viewSourceRecords}
                  </Text>
                </Pressable>
              }
            />
            <Card>
              <View style={styles.chartRow}>
                {stats.dailySeries.map((pt, idx) => (
                  <View key={`${pt.label}-${idx}`} style={styles.barCol}>
                    <Text style={[styles.barVal, { color: palette.textSecondary }]}>
                      {pt.value}
                    </Text>
                    <View
                      style={[styles.barTrack, { backgroundColor: palette.surfaceMuted }]}
                    >
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${Math.max(8, Math.round((pt.value / maxDaily) * 100))}%`,
                            backgroundColor:
                              pt.value > 0 ? palette.accent : palette.border,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.barDate, { color: palette.textMuted }]}>
                      {pt.label}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          </View>

          {stats.byCoop.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t.eggs.metrics.byCoop} />
              <Card>
                {stats.byCoop.map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.rowItem,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.rowTitle, { color: palette.text }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.rowValue, { color: palette.primary }]}>
                      {item.total} {t.common.eggsUnit}
                    </Text>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}

          {stats.byGroup.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t.eggs.metrics.byGroup} />
              <Card>
                {stats.byGroup.map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.rowItem,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.rowTitle, { color: palette.text }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.rowValue, { color: palette.accent }]}>
                      {item.total} {t.common.eggsUnit}
                    </Text>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeader title={t.stats.individualProductionTitle} />
            <Card variant={stats.byHen.length === 0 ? "muted" : "default"}>
              {stats.byHen.length > 0 ? (
                stats.byHen.map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.rowItem,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.rowTitle, { color: palette.text }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.rowValue, { color: palette.primary }]}>
                      {item.total} {t.common.eggsUnit}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
                  {t.stats.noIndividualProduction}
                </Text>
              )}
            </Card>
          </View>
        </>
      ) : null}

      {/* SEGMENT 2: ECONOMY */}
      {segment === "economy" ? (
        <>
          <View style={styles.grid}>
            <MetricTile
              label={t.economy.summary.collectedIncome}
              value={formatCents(stats.collectedIncomeCents, locale)}
              sublabel={formatDelta(stats.incomeComparison.deltaPercent)}
              icon={<Coins size={18} color={palette.success} />}
            />
            <MetricTile
              label={t.economy.summary.expenses}
              value={formatCents(stats.totalExpensesCents, locale)}
              sublabel={formatDelta(stats.expensesComparison.deltaPercent)}
              icon={<Receipt size={18} color={palette.danger} />}
            />
          </View>
          <View style={styles.grid}>
            <MetricTile
              label={t.economy.summary.netProfit}
              value={formatCents(stats.netProfitCents, locale)}
              icon={<BarChart3 size={18} color={palette.primary} />}
            />
            <MetricTile
              label={t.economy.summary.pendingReceivables}
              value={formatCents(stats.pendingReceivablesCents, locale)}
              icon={<Coins size={18} color={palette.warning} />}
            />
          </View>

          <View style={styles.section}>
            <SectionHeader
              title={t.stats.monthlyEvolutionTitle}
              right={
                <View style={styles.sourceBtnsRow}>
                  <Pressable
                    onPress={() => setSourceModal("sales")}
                    style={[styles.sourceBtn, { backgroundColor: palette.primarySoft }]}
                  >
                    <Text style={[styles.sourceBtnText, { color: palette.primary }]}>
                      {t.economy.segments.sales}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setSourceModal("expenses")}
                    style={[styles.sourceBtn, { backgroundColor: palette.dangerSoft }]}
                  >
                    <Text style={[styles.sourceBtnText, { color: palette.danger }]}>
                      {t.economy.segments.expenses}
                    </Text>
                  </Pressable>
                </View>
              }
            />
            <Card>
              <View style={styles.chartRow}>
                {stats.monthlySeries.map((m) => (
                  <View key={m.month} style={styles.barCol}>
                    <View style={styles.dualBarTrack}>
                      <View
                        style={[
                          styles.dualBar,
                          {
                            height: `${Math.max(
                              6,
                              Math.round((m.incomeCents / maxMonthly) * 100)
                            )}%`,
                            backgroundColor: palette.success,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.dualBar,
                          {
                            height: `${Math.max(
                              6,
                              Math.round((m.expensesCents / maxMonthly) * 100)
                            )}%`,
                            backgroundColor: palette.danger,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.barDate, { color: palette.textMuted }]}>
                      {m.month.slice(5, 7)}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          </View>

          {stats.expensesByCategory.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t.stats.expensesByCategoryTitle} />
              <Card>
                {stats.expensesByCategory.map((item, idx) => (
                  <View
                    key={item.category}
                    style={[
                      styles.rowItem,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.rowTitle, { color: palette.text }]}>
                      {t.economy.expenses.categories[item.category]}
                    </Text>
                    <Text style={[styles.rowValue, { color: palette.danger }]}>
                      {formatCents(item.totalCents, locale)}
                    </Text>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}

          {stats.salesByBuyer.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t.stats.salesByBuyerTitle} />
              <Card>
                {stats.salesByBuyer.map((item, idx) => (
                  <View
                    key={item.buyerId}
                    style={[
                      styles.rowItem,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.rowTitle, { color: palette.text }]}>
                      {item.buyerId === "occasional"
                        ? t.economy.sales.occasionalBuyer
                        : item.buyerName}{" "}
                      ({item.eggs} {t.common.eggsUnit})
                    </Text>
                    <Text style={[styles.rowValue, { color: palette.success }]}>
                      {formatCents(item.totalCents, locale)}
                    </Text>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeader title={t.stats.annualSummaryTitle} />
            <Card variant="muted">
              <View style={styles.rowItem}>
                <Text style={[styles.rowTitle, { color: palette.text }]}>
                  {t.stats.annualEggsLabel}
                </Text>
                <Text style={[styles.rowValue, { color: palette.primary }]}>
                  {stats.annualEggs} ({t.stats.prevYearEggsLabel}: {stats.prevAnnualEggs})
                </Text>
              </View>
              <View style={[styles.rowItem, { borderTopWidth: 1, borderTopColor: palette.border }]}>
                <Text style={[styles.rowTitle, { color: palette.text }]}>
                  {t.economy.summary.netProfit}
                </Text>
                <Text style={[styles.rowValue, { color: palette.text }]}>
                  {formatCents(stats.annualNetProfitCents, locale)}
                </Text>
              </View>
            </Card>
          </View>
        </>
      ) : null}

      {/* SEGMENT 3: PROFITABILITY */}
      {segment === "profitability" ? (
        <>
          <View style={styles.grid}>
            <MetricTile
              label={t.stats.feedCostLabel}
              value={formatCents(stats.feedExpensesCents, locale)}
              icon={<Receipt size={18} color={palette.warning} />}
            />
            <MetricTile
              label={t.stats.totalCostLabel}
              value={formatCents(stats.totalExpensesCents, locale)}
              icon={<Coins size={18} color={palette.danger} />}
            />
          </View>

          <Card>
            <View style={styles.rowItem}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                {t.stats.costPerEggLabel}
              </Text>
              <Text style={[styles.rowValue, { color: palette.text }]}>
                {stats.costPerEggCents !== null
                  ? formatCents(stats.costPerEggCents, locale)
                  : t.stats.insufficientData}
              </Text>
            </View>
            <View style={[styles.rowItem, { borderTopWidth: 1, borderTopColor: palette.border }]}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                {t.stats.costPerDozenLabel}
              </Text>
              <Text style={[styles.rowValue, { color: palette.text }]}>
                {stats.costPerDozenCents !== null
                  ? formatCents(stats.costPerDozenCents, locale)
                  : t.stats.insufficientData}
              </Text>
            </View>
            <View style={[styles.rowItem, { borderTopWidth: 1, borderTopColor: palette.border }]}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                {t.stats.avgIncomePerDozenLabel}
              </Text>
              <Text style={[styles.rowValue, { color: palette.success }]}>
                {stats.avgIncomePerDozenCents !== null
                  ? formatCents(stats.avgIncomePerDozenCents, locale)
                  : t.stats.insufficientData}
              </Text>
            </View>
            <View style={[styles.rowItem, { borderTopWidth: 1, borderTopColor: palette.border }]}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                {t.stats.marginPerDozenLabel}
              </Text>
              <Text
                style={[
                  styles.rowValue,
                  {
                    color:
                      stats.marginPerDozenCents !== null && stats.marginPerDozenCents >= 0
                        ? palette.success
                        : palette.danger,
                  },
                ]}
              >
                {stats.marginPerDozenCents !== null
                  ? formatCents(stats.marginPerDozenCents, locale)
                  : t.stats.insufficientData}
              </Text>
            </View>
          </Card>

          <View style={styles.section}>
            <SectionHeader title={t.stats.coopProfitabilityTitle} />
            <Card variant="muted">
              <Text style={[styles.noteText, { color: palette.textSecondary }]}>
                {t.stats.coopDirectCostNote}
              </Text>
              {stats.coopProfitability.map((cp, idx) => (
                <View
                  key={cp.coopId}
                  style={[
                    styles.rowItem,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: palette.text }]}>
                      {cp.coopName}
                    </Text>
                    <Text style={[styles.metaText, { color: palette.textMuted }]}>
                      {cp.eggsCollected} {t.common.eggsUnit} ·{" "}
                      {formatCents(cp.directExpensesCents, locale)}
                    </Text>
                  </View>
                  <Text style={[styles.rowValue, { color: palette.primary }]}>
                    {cp.hasSufficientData && cp.costPerDozenCents !== null
                      ? `${formatCents(cp.costPerDozenCents, locale)}/12`
                      : t.stats.insufficientData}
                  </Text>
                </View>
              ))}
            </Card>
          </View>
        </>
      ) : null}

      {/* Source Records Drill-down Modal */}
      <Modal
        visible={Boolean(sourceModal)}
        transparent
        animationType="slide"
        onRequestClose={() => setSourceModal(null)}
      >
        <View style={styles.backdrop}>
          <View
            style={[
              styles.sheet,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.sheetTitle, { color: palette.text }]}>
              {t.stats.sourceRecordsTitle}
            </Text>
            <ScrollView style={{ maxHeight: 380 }}>
              {sourceModal === "collections" ? (
                stats.sourceCollections.length > 0 ? (
                  stats.sourceCollections.map((c) => (
                    <View
                      key={c.id}
                      style={[styles.rowItem, { borderBottomWidth: 1, borderBottomColor: palette.border }]}
                    >
                      <Text style={{ color: palette.text }}>
                        {formatDateShort(c.collectedAt, locale)}
                      </Text>
                      <Text style={{ color: palette.primary, fontWeight: "700" }}>
                        {c.quantity} {t.common.eggsUnit}
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={{ color: palette.textMuted }}>{t.stats.noSourceRecords}</Text>
                )
              ) : sourceModal === "sales" ? (
                stats.sourceSales.length > 0 ? (
                  stats.sourceSales.map((s) => (
                    <View
                      key={s.id}
                      style={[styles.rowItem, { borderBottomWidth: 1, borderBottomColor: palette.border }]}
                    >
                      <Text style={{ color: palette.text }}>
                        {formatDateShort(s.soldAt, locale)} · {s.eggQuantity}{" "}
                        {t.common.eggsUnit}
                      </Text>
                      <Text style={{ color: palette.success, fontWeight: "700" }}>
                        {formatCents(s.paidCents, locale)}
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={{ color: palette.textMuted }}>{t.stats.noSourceRecords}</Text>
                )
              ) : stats.sourceExpenses.length > 0 ? (
                stats.sourceExpenses.map((e) => (
                  <View
                    key={e.id}
                    style={[styles.rowItem, { borderBottomWidth: 1, borderBottomColor: palette.border }]}
                  >
                    <Text style={{ color: palette.text, flex: 1 }}>
                      {e.title} ({formatDateShort(e.incurredAt, locale)})
                    </Text>
                    <Text style={{ color: palette.danger, fontWeight: "700" }}>
                      -{formatCents(e.amountCents, locale)}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={{ color: palette.textMuted }}>{t.stats.noSourceRecords}</Text>
              )}
            </ScrollView>
            <Pressable
              onPress={() => setSourceModal(null)}
              style={[styles.closeBtn, { backgroundColor: palette.primary }]}
            >
              <Text style={[styles.closeBtnText, { color: palette.onPrimary }]}>
                {t.flock.actions.back}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: SPACING.xs,
  },
  headerText: {
    gap: 4,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs + 2,
  },
  filterChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: "600",
  },
  grid: {
    flexDirection: "row",
    gap: SPACING.md,
  },
  section: {
    gap: SPACING.sm,
  },
  sourceBtnsRow: {
    flexDirection: "row",
    gap: SPACING.xs,
  },
  sourceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs + 1,
    borderRadius: RADIUS.full,
  },
  sourceBtnText: {
    fontSize: 11,
    fontWeight: "700",
  },
  chartRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 124,
    gap: SPACING.sm,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    height: "100%",
  },
  barVal: {
    fontSize: 11,
    fontWeight: "700",
  },
  barTrack: {
    flex: 1,
    width: "100%",
    maxWidth: 26,
    borderRadius: RADIUS.sm,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
    borderRadius: RADIUS.sm,
  },
  dualBarTrack: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    width: "100%",
    justifyContent: "center",
  },
  dualBar: {
    width: 10,
    borderRadius: 4,
  },
  barDate: {
    fontSize: 11,
    fontWeight: "600",
  },
  rowItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: SPACING.sm + 2,
    gap: SPACING.md,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
  },
  rowValue: {
    fontSize: 14,
    fontWeight: "800",
  },
  metaText: {
    fontSize: 12,
    marginTop: 2,
  },
  noteText: {
    fontSize: 12,
    marginBottom: SPACING.xs,
  },
  emptyText: {
    fontSize: 13,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.48)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  closeBtn: {
    alignSelf: "flex-end",
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.full,
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
