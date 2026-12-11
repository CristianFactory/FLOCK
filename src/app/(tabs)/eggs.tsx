import { useFocusEffect } from "expo-router";
import {
  ArrowDownRight,
  Calendar,
  Edit3,
  Egg,
  Package,
  Plus,
  Trash2,
  TrendingUp,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  CollectionFormModal,
  type CollectionFormValues,
} from "../../components/eggs/CollectionFormModal";
import {
  MovementFormModal,
  type OutboundMovementType,
} from "../../components/eggs/MovementFormModal";
import { ProductionCalendar } from "../../components/eggs/ProductionCalendar";
import { ConfirmDeleteModal } from "../../components/flock/ConfirmDeleteModal";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { MetricTile } from "../../components/ui/MetricTile";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import {
  computeEggStockSummary,
  computeProductionMetrics,
  eggRepository,
} from "../../core/database/eggRepository";
import { flockRepository, isDemoId } from "../../core/database/flockRepository";
import type {
  Coop,
  EggCollection,
  EggInventoryMovement,
  FlockGroup,
} from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { mapEggError } from "../../core/utils/errorMessages";
import { formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

type EggSegment = "overview" | "stock" | "calendar";

export default function EggsScreen() {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { settings, refreshSummary } = useFlockApp();

  const [segment, setSegment] = useState<EggSegment>("overview");
  const [coopFilter, setCoopFilter] = useState<string>("all");

  const [coops, setCoops] = useState<Coop[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [collections, setCollections] = useState<EggCollection[]>([]);
  const [movements, setMovements] = useState<EggInventoryMovement[]>([]);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(now.toISOString().slice(0, 10));

  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EggCollection | null>(null);
  const [deletingItem, setDeletingItem] = useState<EggCollection | null>(null);
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [defaultModalDate, setDefaultModalDate] = useState<string | undefined>(undefined);

  const loadData = useCallback(async () => {
    const [realCoops, realGroups, realCollections, realMovements] = await Promise.all([
      flockRepository.listCoops(false),
      flockRepository.listGroups({ includeDemo: false }),
      eggRepository.listCollections({ includeDemo: false }),
      eggRepository.listMovements(false),
    ]);

    setCoops(realCoops);
    setGroups(realGroups);
    setCollections(realCollections);
    setMovements(realMovements);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const filteredCollections = useMemo(() => {
    if (coopFilter === "all") return collections;
    return collections.filter((c) => c.coopId === coopFilter);
  }, [collections, coopFilter]);

  const metrics = useMemo(
    () => computeProductionMetrics(filteredCollections, coops, groups),
    [filteredCollections, coops, groups]
  );

  const stock = useMemo(
    () => computeEggStockSummary(collections, movements),
    [collections, movements]
  );

  const maxBar = useMemo(
    () => Math.max(1, ...metrics.dailySeries7d.map((d) => d.total)),
    [metrics.dailySeries7d]
  );

  const maxCoop = useMemo(
    () => Math.max(1, ...metrics.byCoop.map((c) => c.total)),
    [metrics.byCoop]
  );

  const maxGroup = useMemo(
    () => Math.max(1, ...metrics.byGroup.map((g) => g.total)),
    [metrics.byGroup]
  );

  const dayCollections = useMemo(
    () => collections.filter((c) => c.collectedAt === selectedDate),
    [collections, selectedDate]
  );

  const coopNameById = useMemo(
    () => new Map(coops.map((c) => [c.id, c.name])),
    [coops]
  );
  const groupNameById = useMemo(
    () => new Map(groups.map((g) => [g.id, g.name])),
    [groups]
  );

  const handleSaveCollection = async (values: CollectionFormValues) => {
    setFormError(null);
    try {
      if (editingItem) {
        await eggRepository.updateCollection(editingItem.id, values);
      } else {
        await eggRepository.createCollection(values);
      }
      setCollectionModalOpen(false);
      setEditingItem(null);
      setDefaultModalDate(undefined);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleDeleteCollection = async () => {
    if (!deletingItem) return;
    try {
      await eggRepository.deleteCollection(deletingItem.id);
      setDeletingItem(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEggError(err, t.eggs.errors));
      setDeletingItem(null);
    }
  };

  const handleRecordMovement = async (
    movementType: OutboundMovementType,
    quantity: number,
    occurredAt: string,
    notes: string
  ) => {
    setFormError(null);
    try {
      await eggRepository.recordMovement({
        movementType,
        quantity,
        occurredAt,
        referenceType: "manual",
        notes,
      });
      setMovementModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleChangeMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: palette.text }]}>{t.eggs.title}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {t.eggs.subtitle}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            setFormError(null);
            setEditingItem(null);
            setDefaultModalDate(undefined);
            setCollectionModalOpen(true);
          }}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: palette.primary },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Plus size={18} color={palette.onPrimary} />
          <Text style={[styles.addButtonText, { color: palette.onPrimary }]}>
            {t.eggs.quickRegister}
          </Text>
        </Pressable>
      </View>

      {/* Segments */}
      <SegmentedControl<EggSegment>
        value={segment}
        onChange={setSegment}
        options={[
          { value: "overview", label: t.eggs.segments.overview },
          { value: "stock", label: t.eggs.segments.stock },
          { value: "calendar", label: t.eggs.segments.calendar },
        ]}
      />

      {formError && !collectionModalOpen && !movementModalOpen ? (
        <Card variant="muted">
          <Text style={{ color: palette.danger, fontWeight: "600" }}>{formError}</Text>
        </Card>
      ) : null}

      {/* SEGMENT 1: PRODUCTION OVERVIEW */}
      {segment === "overview" ? (
        <>
          {/* Coop Filter */}
          {coops.length > 0 ? (
            <View style={styles.filterRow}>
              <Pressable
                onPress={() => setCoopFilter("all")}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor:
                      coopFilter === "all" ? palette.primary : palette.surface,
                    borderColor:
                      coopFilter === "all" ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    {
                      color:
                        coopFilter === "all" ? palette.onPrimary : palette.textSecondary,
                    },
                  ]}
                >
                  {t.eggs.form.allCoops}
                </Text>
              </Pressable>
              {coops.map((c) => {
                const selected = coopFilter === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setCoopFilter(c.id)}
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
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {/* Metrics Grid */}
          <View style={styles.grid}>
            <MetricTile
              label={t.eggs.metrics.daily}
              value={String(metrics.today)}
              icon={<Egg size={18} color={palette.primary} />}
            />
            <MetricTile
              label={t.eggs.metrics.weekly}
              value={String(metrics.last7Days)}
              sublabel={
                metrics.evolutionPercent !== null
                  ? `${metrics.evolutionPercent >= 0 ? "+" : ""}${metrics.evolutionPercent}%`
                  : undefined
              }
              icon={<TrendingUp size={18} color={palette.primary} />}
            />
          </View>
          <View style={styles.grid}>
            <MetricTile
              label={t.eggs.metrics.monthly}
              value={String(metrics.thisMonth)}
              icon={<Calendar size={18} color={palette.primary} />}
            />
            <MetricTile
              label={t.eggs.metrics.annual}
              value={String(metrics.thisYear)}
              sublabel={`${t.eggs.metrics.average7d}: ${metrics.dailyAverage7d}`}
              icon={<Package size={18} color={palette.primary} />}
            />
          </View>

          {/* 7-day bar chart */}
          <View style={styles.section}>
            <SectionHeader title={t.eggs.metrics.evolution} />
            <Card>
              <View style={styles.chartRow}>
                {metrics.dailySeries7d.map((pt) => {
                  const heightPct = Math.max(8, Math.round((pt.total / maxBar) * 100));
                  return (
                    <View key={pt.date} style={styles.barCol}>
                      <Text style={[styles.barVal, { color: palette.textSecondary }]}>
                        {pt.total}
                      </Text>
                      <View
                        style={[styles.barTrack, { backgroundColor: palette.surfaceMuted }]}
                      >
                        <View
                          style={[
                            styles.barFill,
                            {
                              height: `${heightPct}%`,
                              backgroundColor:
                                pt.total > 0 ? palette.accent : palette.border,
                            },
                          ]}
                        />
                      </View>
                      <Text style={[styles.barDate, { color: palette.textMuted }]}>
                        {pt.date.slice(8, 10)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Card>
          </View>

          {/* Comparison by Coop & Group */}
          {metrics.byCoop.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t.eggs.metrics.byCoop} />
              <Card>
                <View style={styles.compList}>
                  {metrics.byCoop.map((item) => (
                    <View key={item.coopId} style={styles.compRow}>
                      <View style={styles.compHeader}>
                        <Text style={[styles.compName, { color: palette.text }]}>
                          {item.coopName}
                        </Text>
                        <Text style={[styles.compVal, { color: palette.primary }]}>
                          {item.total} {t.common.eggsUnit}
                        </Text>
                      </View>
                      <View
                        style={[styles.hTrack, { backgroundColor: palette.surfaceMuted }]}
                      >
                        <View
                          style={[
                            styles.hFill,
                            {
                              width: `${Math.round((item.total / maxCoop) * 100)}%`,
                              backgroundColor: palette.primary,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </Card>
            </View>
          ) : null}

          {metrics.byGroup.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t.eggs.metrics.byGroup} />
              <Card>
                <View style={styles.compList}>
                  {metrics.byGroup.map((item) => (
                    <View key={item.groupId} style={styles.compRow}>
                      <View style={styles.compHeader}>
                        <Text style={[styles.compName, { color: palette.text }]}>
                          {item.groupName}
                        </Text>
                        <Text style={[styles.compVal, { color: palette.accent }]}>
                          {item.total} {t.common.eggsUnit}
                        </Text>
                      </View>
                      <View
                        style={[styles.hTrack, { backgroundColor: palette.surfaceMuted }]}
                      >
                        <View
                          style={[
                            styles.hFill,
                            {
                              width: `${Math.round((item.total / maxGroup) * 100)}%`,
                              backgroundColor: palette.accent,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </Card>
            </View>
          ) : null}

          {/* Recent Collections with Edit / Delete */}
          <View style={styles.section}>
            <SectionHeader title={t.dashboard.recentCollectionsTitle} />
            <Card>
              {filteredCollections.length > 0 ? (
                <View style={styles.list}>
                  {filteredCollections.slice(0, 20).map((item, idx) => (
                    <View
                      key={item.id}
                      style={[
                        styles.listRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.listTitle, { color: palette.text }]}>
                          {item.quantity} {t.common.eggsUnit}
                          {item.coopId && coopNameById.get(item.coopId)
                            ? ` · ${coopNameById.get(item.coopId)}`
                            : ""}
                        </Text>
                        <Text style={[styles.listSub, { color: palette.textMuted }]}>
                          {formatDateShort(item.collectedAt, locale)}
                          {item.collectedTime ? ` ${item.collectedTime}` : ""}
                          {item.groupId && groupNameById.get(item.groupId)
                            ? ` · ${groupNameById.get(item.groupId)}`
                            : ""}
                          {item.brokenCount > 0
                            ? ` · ${item.brokenCount} ${t.dashboard.brokenShort}`
                            : ""}
                        </Text>
                      </View>
                      {!isDemoId(item.id) ? (
                        <View style={styles.rowActions}>
                          <Pressable
                            onPress={() => {
                              setFormError(null);
                              setEditingItem(item);
                              setCollectionModalOpen(true);
                            }}
                            style={[
                              styles.smallIconBtn,
                              { backgroundColor: palette.surfaceMuted },
                            ]}
                          >
                            <Edit3 size={14} color={palette.primary} />
                          </Pressable>
                          <Pressable
                            onPress={() => setDeletingItem(item)}
                            style={[
                              styles.smallIconBtn,
                              { backgroundColor: palette.dangerSoft },
                            ]}
                          >
                            <Trash2 size={14} color={palette.danger} />
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                  {t.dashboard.noCollections}
                </Text>
              )}
            </Card>
          </View>
        </>
      ) : null}

      {/* SEGMENT 2: INVENTORY / STOCK */}
      {segment === "stock" ? (
        <>
          <SectionHeader
            title={t.eggs.stock.title}
            right={
              <Pressable
                onPress={() => {
                  setFormError(null);
                  setMovementModalOpen(true);
                }}
                style={[styles.smallAdd, { backgroundColor: palette.primary }]}
              >
                <ArrowDownRight size={14} color={palette.onPrimary} />
                <Text style={[styles.smallAddText, { color: palette.onPrimary }]}>
                  {t.eggs.stock.registerMovement}
                </Text>
              </Pressable>
            }
          />
          <Card>
            <View style={styles.stockGrid}>
              <View style={styles.stockItem}>
                <Text style={[styles.stockLabel, { color: palette.textMuted }]}>
                  {t.eggs.stock.available}
                </Text>
                <Text style={[styles.stockValue, { color: palette.primary }]}>
                  {stock.available}
                </Text>
              </View>
              <View style={styles.stockItem}>
                <Text style={[styles.stockLabel, { color: palette.textMuted }]}>
                  {t.eggs.stock.collected}
                </Text>
                <Text style={[styles.stockValue, { color: palette.text }]}>
                  {stock.collectedNet}
                </Text>
              </View>
              <View style={styles.stockItem}>
                <Text style={[styles.stockLabel, { color: palette.textMuted }]}>
                  {t.eggs.stock.sold}
                </Text>
                <Text style={[styles.stockValue, { color: palette.success }]}>
                  {stock.sold}
                </Text>
              </View>
              <View style={styles.stockItem}>
                <Text style={[styles.stockLabel, { color: palette.textMuted }]}>
                  {t.eggs.stock.reserved}
                </Text>
                <Text style={[styles.stockValue, { color: palette.warning }]}>
                  {stock.reserved}
                </Text>
              </View>
              <View style={styles.stockItem}>
                <Text style={[styles.stockLabel, { color: palette.textMuted }]}>
                  {t.eggs.stock.consumed}
                </Text>
                <Text style={[styles.stockValue, { color: palette.text }]}>
                  {stock.consumed}
                </Text>
              </View>
              <View style={styles.stockItem}>
                <Text style={[styles.stockLabel, { color: palette.textMuted }]}>
                  {t.eggs.stock.broken}
                </Text>
                <Text style={[styles.stockValue, { color: palette.danger }]}>
                  {stock.broken}
                </Text>
              </View>
            </View>
          </Card>

          <View style={styles.section}>
            <SectionHeader title={t.eggs.stock.movementsHistory} />
            <Card>
              {movements.length > 0 ? (
                <View style={styles.list}>
                  {movements.map((m, idx) => (
                    <View
                      key={m.id}
                      style={[
                        styles.listRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.listTitle, { color: palette.text }]}>
                          -{m.quantity} {t.common.eggsUnit} ·{" "}
                          {m.movementType !== "collection"
                            ? t.eggs.stock.types[m.movementType]
                            : ""}
                        </Text>
                        <Text style={[styles.listSub, { color: palette.textMuted }]}>
                          {formatDateShort(m.occurredAt, locale)}
                          {m.notes ? ` · ${m.notes}` : ""}
                        </Text>
                      </View>
                      <Badge label={m.referenceType} tone="neutral" />
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                  {t.eggs.stock.noMovements}
                </Text>
              )}
            </Card>
          </View>
        </>
      ) : null}

      {/* SEGMENT 3: CALENDAR */}
      {segment === "calendar" ? (
        <>
          <Card>
            <ProductionCalendar
              year={calYear}
              monthIndex={calMonth}
              selectedDate={selectedDate}
              collections={collections}
              locale={settings.locale}
              onSelectDate={setSelectedDate}
              onChangeMonth={handleChangeMonth}
            />
          </Card>

          <View style={styles.section}>
            <SectionHeader
              title={`${t.eggs.calendar.dayDetailTitle} (${formatDateShort(selectedDate, locale)})`}
              right={
                <Pressable
                  onPress={() => {
                    setFormError(null);
                    setEditingItem(null);
                    setDefaultModalDate(selectedDate);
                    setCollectionModalOpen(true);
                  }}
                  style={[styles.smallAdd, { backgroundColor: palette.primary }]}
                >
                  <Plus size={14} color={palette.onPrimary} />
                  <Text style={[styles.smallAddText, { color: palette.onPrimary }]}>
                    {t.eggs.quickRegister}
                  </Text>
                </Pressable>
              }
            />
            <Card>
              {dayCollections.length > 0 ? (
                <View style={styles.list}>
                  {dayCollections.map((item, idx) => (
                    <View
                      key={item.id}
                      style={[
                        styles.listRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.listTitle, { color: palette.text }]}>
                          {item.quantity} {t.common.eggsUnit}
                          {item.coopId && coopNameById.get(item.coopId)
                            ? ` · ${coopNameById.get(item.coopId)}`
                            : ""}
                        </Text>
                        <Text style={[styles.listSub, { color: palette.textMuted }]}>
                          {item.collectedTime ?? ""}
                          {item.notes ? ` · ${item.notes}` : ""}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                  {t.eggs.calendar.noDayRecords}
                </Text>
              )}
            </Card>
          </View>
        </>
      ) : null}

      <CollectionFormModal
        visible={collectionModalOpen}
        initialItem={editingItem}
        defaultDate={defaultModalDate}
        coops={coops}
        groups={groups}
        errorMessage={formError}
        onSubmit={handleSaveCollection}
        onClose={() => {
          setCollectionModalOpen(false);
          setEditingItem(null);
          setDefaultModalDate(undefined);
        }}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingItem)}
        title={t.flock.actions.confirmDeleteTitle}
        message={t.eggs.deleteCollectionConfirm}
        confirmLabel={t.flock.actions.delete}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleDeleteCollection}
        onCancel={() => setDeletingItem(null)}
      />

      <MovementFormModal
        visible={movementModalOpen}
        availableEggs={stock.available}
        errorMessage={formError}
        onSubmit={handleRecordMovement}
        onClose={() => setMovementModalOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.md,
    paddingTop: SPACING.xs,
  },
  headerText: {
    flex: 1,
    gap: 2,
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
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.full,
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: "700",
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
  chartRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 132,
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
  barDate: {
    fontSize: 11,
    fontWeight: "600",
  },
  compList: {
    gap: SPACING.md,
  },
  compRow: {
    gap: 6,
  },
  compHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  compName: {
    fontSize: 13,
    fontWeight: "600",
  },
  compVal: {
    fontSize: 13,
    fontWeight: "700",
  },
  hTrack: {
    height: 7,
    borderRadius: RADIUS.full,
    overflow: "hidden",
  },
  hFill: {
    height: "100%",
    borderRadius: RADIUS.full,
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
  listTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  listSub: {
    fontSize: 12,
    marginTop: 2,
  },
  rowActions: {
    flexDirection: "row",
    gap: SPACING.xs + 2,
  },
  smallIconBtn: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.full,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 13,
  },
  smallAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
  },
  smallAddText: {
    fontSize: 12,
    fontWeight: "700",
  },
  stockGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: SPACING.md,
    columnGap: SPACING.lg,
  },
  stockItem: {
    width: "45%",
    minWidth: 120,
    gap: 2,
  },
  stockLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  stockValue: {
    fontSize: 22,
    fontWeight: "800",
  },
});
