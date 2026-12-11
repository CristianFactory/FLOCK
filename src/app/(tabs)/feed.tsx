import { useFocusEffect } from "expo-router";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckSquare,
  Droplets,
  Edit3,
  Plus,
  SlidersHorizontal,
  Square,
  Trash2,
  Wheat,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CareTaskModal } from "../../components/feed/CareTaskModal";
import {
  StockActionModal,
  type StockActionMode,
  type StockActionValues,
} from "../../components/feed/StockActionModal";
import {
  SupplyFormModal,
  type SupplyFormValues,
} from "../../components/feed/SupplyFormModal";
import { WaterCareModal } from "../../components/feed/WaterCareModal";
import { ConfirmDeleteModal } from "../../components/flock/ConfirmDeleteModal";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { feedRepository, isLowFeedStock } from "../../core/database/feedRepository";
import { flockRepository } from "../../core/database/flockRepository";
import type {
  Coop,
  FeedConsumptionLog,
  FeedInventoryMovement,
  FeedSupply,
  FlockGroup,
  Hen,
  Reminder,
  ReminderFrequency,
  WaterCareLog,
  WaterCareType,
} from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { mapFeedError } from "../../core/utils/errorMessages";
import { formatCents, formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

type FeedSegment = "stock" | "consumption" | "waterCare" | "history";

export default function FeedScreen() {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { refreshSummary } = useFlockApp();

  const [segment, setSegment] = useState<FeedSegment>("stock");

  const [supplies, setSupplies] = useState<FeedSupply[]>([]);
  const [consumptions, setConsumptions] = useState<FeedConsumptionLog[]>([]);
  const [movements, setMovements] = useState<FeedInventoryMovement[]>([]);
  const [waterCareLogs, setWaterCareLogs] = useState<WaterCareLog[]>([]);
  const [careReminders, setCareReminders] = useState<Reminder[]>([]);
  const [coops, setCoops] = useState<Coop[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);

  const [supplyModalOpen, setSupplyModalOpen] = useState(false);
  const [editingSupply, setEditingSupply] = useState<FeedSupply | null>(null);
  const [deletingSupply, setDeletingSupply] = useState<FeedSupply | null>(null);

  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockActionMode, setStockActionMode] = useState<StockActionMode>("purchase");
  const [selectedSupply, setSelectedSupply] = useState<FeedSupply | null>(null);

  const [waterModalOpen, setWaterModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [
      supList,
      conList,
      movList,
      wCareList,
      remList,
      coopList,
      groupList,
      henList,
    ] = await Promise.all([
      feedRepository.listSupplies(),
      feedRepository.listConsumptionLogs(),
      feedRepository.listInventoryMovements(),
      feedRepository.listWaterCareLogs(),
      feedRepository.listCareReminders(),
      flockRepository.listCoops(false),
      flockRepository.listGroups({ includeDemo: false }),
      flockRepository.listHens({ includeDemo: false }),
    ]);

    setSupplies(supList);
    setConsumptions(conList);
    setMovements(movList);
    setWaterCareLogs(wCareList);
    setCareReminders(remList);
    setCoops(coopList);
    setGroups(groupList);
    setHens(henList);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const supplyById = useMemo(
    () => new Map(supplies.map((s) => [s.id, s])),
    [supplies]
  );
  const coopNameById = useMemo(
    () => new Map(coops.map((c) => [c.id, c.name])),
    [coops]
  );
  const groupNameById = useMemo(
    () => new Map(groups.map((g) => [g.id, g.name])),
    [groups]
  );
  const henNameById = useMemo(
    () =>
      new Map(
        hens.map((h) => [h.id, h.name ? `${h.name} (${h.ringCode})` : h.ringCode])
      ),
    [hens]
  );

  const handleSaveSupply = async (values: SupplyFormValues) => {
    setFormError(null);
    try {
      if (editingSupply) {
        await feedRepository.updateSupply(editingSupply.id, {
          name: values.name,
          category: values.category,
          unit: values.unit,
          lowStockThreshold: values.lowStockThreshold,
          notes: values.notes,
        });
      } else {
        await feedRepository.createSupply(values);
      }
      setSupplyModalOpen(false);
      setEditingSupply(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapFeedError(err, t.feed.errors));
    }
  };

  const handleDeleteSupply = async () => {
    if (!deletingSupply) return;
    await feedRepository.deleteSupply(deletingSupply.id);
    setDeletingSupply(null);
    await loadData();
    await refreshSummary();
  };

  const handleStockAction = async (values: StockActionValues) => {
    if (!selectedSupply) return;
    setFormError(null);
    try {
      if (values.mode === "purchase") {
        await feedRepository.recordPurchase({
          supplyId: selectedSupply.id,
          quantityAdded: values.quantity,
          totalCostCents: Math.max(0, values.totalCostCents),
          supplier: values.supplier,
          occurredAt: values.date,
          notes: values.notes,
        });
      } else if (values.mode === "consumption") {
        await feedRepository.recordConsumption({
          supplyId: selectedSupply.id,
          coopId: values.targetType === "coop" ? values.targetId : null,
          groupId: values.targetType === "group" ? values.targetId : null,
          henId: values.targetType === "hen" ? values.targetId : null,
          quantityUsed: values.quantity,
          loggedAt: values.date,
          notes: values.notes,
        });
      } else {
        await feedRepository.recordAdjustment({
          supplyId: selectedSupply.id,
          newQuantity: values.quantity,
          occurredAt: values.date,
          notes: values.notes,
        });
      }
      setStockModalOpen(false);
      setSelectedSupply(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapFeedError(err, t.feed.errors));
    }
  };

  const handleCreateWaterCare = async (
    careType: WaterCareType,
    coopId: string | null,
    loggedAt: string,
    notes: string
  ) => {
    setFormError(null);
    try {
      await feedRepository.createWaterCareLog({ careType, coopId, loggedAt, notes });
      setWaterModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(mapFeedError(err, t.feed.errors));
    }
  };

  const handleCreateCareTask = async (
    title: string,
    category: "feeding" | "cleaning",
    dueAt: string,
    frequency: ReminderFrequency
  ) => {
    setFormError(null);
    try {
      await feedRepository.createCareReminder({ title, category, dueAt, frequency });
      setTaskModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(mapFeedError(err, t.feed.errors));
    }
  };

  const handleToggleTask = async (rem: Reminder) => {
    await feedRepository.toggleCareReminder(rem.id, !rem.isCompleted);
    await loadData();
  };

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: palette.text }]}>{t.feed.title}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {t.feed.subtitle}
          </Text>
        </View>
        {segment === "waterCare" ? (
          <Pressable
            onPress={() => {
              setFormError(null);
              setWaterModalOpen(true);
            }}
            style={({ pressed }) => [
              styles.addButton,
              { backgroundColor: palette.primary },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Plus size={18} color={palette.onPrimary} />
            <Text style={[styles.addButtonText, { color: palette.onPrimary }]}>
              {t.feed.newWaterCare}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => {
              setFormError(null);
              setEditingSupply(null);
              setSupplyModalOpen(true);
            }}
            style={({ pressed }) => [
              styles.addButton,
              { backgroundColor: palette.primary },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Plus size={18} color={palette.onPrimary} />
            <Text style={[styles.addButtonText, { color: palette.onPrimary }]}>
              {t.feed.newSupply}
            </Text>
          </Pressable>
        )}
      </View>

      {/* Segments */}
      <SegmentedControl<FeedSegment>
        value={segment}
        onChange={setSegment}
        options={[
          { value: "stock", label: t.feed.segments.stock },
          { value: "consumption", label: t.feed.segments.consumption },
          { value: "waterCare", label: t.feed.segments.waterCare },
          { value: "history", label: t.feed.segments.history },
        ]}
      />

      {/* SEGMENT 1: SUPPLIES & STOCK */}
      {segment === "stock" ? (
        supplies.length > 0 ? (
          <View style={styles.list}>
            {supplies.map((s) => {
              const low = isLowFeedStock(s);
              const out = s.quantity <= 0;
              return (
                <Card key={s.id}>
                  <View style={styles.cardTop}>
                    <View style={styles.cardTitleWrap}>
                      <Wheat size={16} color={palette.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: palette.text }]}>
                          {s.name}
                        </Text>
                        <Text style={[styles.metaText, { color: palette.textMuted }]}>
                          {t.feed.categories[s.category]} · {s.quantity}{" "}
                          {t.feed.units[s.unit]}
                          {s.costPerUnitCents > 0
                            ? ` · ${formatCents(s.costPerUnitCents, locale)}/${t.feed.units[s.unit]}`
                            : ""}
                        </Text>
                      </View>
                    </View>
                    {out ? (
                      <Badge label={t.feed.outOfStockBadge} tone="danger" />
                    ) : low ? (
                      <Badge label={t.feed.lowStockBadge} tone="warning" />
                    ) : null}
                  </View>

                  <View style={styles.actionsWrap}>
                    <Pressable
                      onPress={() => {
                        setFormError(null);
                        setSelectedSupply(s);
                        setStockActionMode("purchase");
                        setStockModalOpen(true);
                      }}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.primarySoft,
                          borderColor: palette.primary,
                        },
                      ]}
                    >
                      <ArrowUpRight size={13} color={palette.primary} />
                      <Text style={[styles.pillText, { color: palette.primary }]}>
                        {t.feed.recordPurchase}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setFormError(null);
                        setSelectedSupply(s);
                        setStockActionMode("consumption");
                        setStockModalOpen(true);
                      }}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.accentSoft,
                          borderColor: palette.accent,
                        },
                      ]}
                    >
                      <ArrowDownRight size={13} color={palette.success} />
                      <Text style={[styles.pillText, { color: palette.success }]}>
                        {t.feed.recordConsumption}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setFormError(null);
                        setSelectedSupply(s);
                        setStockActionMode("adjustment");
                        setStockModalOpen(true);
                      }}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.surfaceMuted,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <SlidersHorizontal size={13} color={palette.text} />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setFormError(null);
                        setEditingSupply(s);
                        setSupplyModalOpen(true);
                      }}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.surfaceMuted,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Edit3 size={13} color={palette.text} />
                    </Pressable>
                    <Pressable
                      onPress={() => setDeletingSupply(s)}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.dangerSoft,
                          borderColor: palette.danger,
                        },
                      ]}
                    >
                      <Trash2 size={13} color={palette.danger} />
                    </Pressable>
                  </View>
                </Card>
              );
            })}
          </View>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.feed.noSupplies}
            </Text>
          </Card>
        )
      ) : null}

      {/* SEGMENT 2: CONSUMPTION HISTORY */}
      {segment === "consumption" ? (
        consumptions.length > 0 ? (
          <Card>
            <View style={styles.list}>
              {consumptions.map((c, idx) => {
                const supply = supplyById.get(c.supplyId);
                const target = c.henId
                  ? henNameById.get(c.henId)
                  : c.groupId
                    ? groupNameById.get(c.groupId)
                    : c.coopId
                      ? coopNameById.get(c.coopId)
                      : null;

                return (
                  <View
                    key={c.id}
                    style={[
                      styles.rowItem,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowTitle, { color: palette.text }]}>
                        {supply?.name ?? c.supplyId} · -{c.quantityUsed}{" "}
                        {supply ? t.feed.units[supply.unit] : ""}
                      </Text>
                      <Text style={[styles.metaText, { color: palette.textMuted }]}>
                        {formatDateShort(c.loggedAt, locale)}
                        {target ? ` · ${target}` : ""}
                        {c.estimatedCostCents > 0
                          ? ` · ${t.feed.estimatedCostLabel}: ${formatCents(c.estimatedCostCents, locale)}`
                          : ""}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.feed.noConsumptions}
            </Text>
          </Card>
        )
      ) : null}

      {/* SEGMENT 3: WATER & DAILY CARE + PERIODIC TASKS */}
      {segment === "waterCare" ? (
        <>
          <View style={styles.section}>
            <SectionHeader
              title={t.feed.careTasksTitle}
              right={
                <Pressable
                  onPress={() => {
                    setFormError(null);
                    setTaskModalOpen(true);
                  }}
                  style={[styles.smallAdd, { backgroundColor: palette.primary }]}
                >
                  <Plus size={14} color={palette.onPrimary} />
                  <Text style={[styles.smallAddText, { color: palette.onPrimary }]}>
                    {t.feed.newCareTask}
                  </Text>
                </Pressable>
              }
            />
            {careReminders.length > 0 ? (
              <Card>
                <View style={styles.list}>
                  {careReminders.map((rem, idx) => (
                    <Pressable
                      key={rem.id}
                      onPress={() => handleToggleTask(rem)}
                      style={[
                        styles.taskRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                      ]}
                    >
                      {rem.isCompleted ? (
                        <CheckSquare size={18} color={palette.success} />
                      ) : (
                        <Square size={18} color={palette.primary} />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.rowTitle,
                            {
                              color: rem.isCompleted ? palette.textMuted : palette.text,
                              textDecorationLine: rem.isCompleted
                                ? "line-through"
                                : "none",
                            },
                          ]}
                        >
                          {rem.title}
                        </Text>
                        <Text style={[styles.metaText, { color: palette.textMuted }]}>
                          {t.reminders.frequencies[rem.frequency]} ·{" "}
                          {formatDateShort(rem.dueAt, locale)}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </Card>
            ) : null}
          </View>

          <View style={styles.section}>
            <SectionHeader title={t.feed.segments.waterCare} />
            {waterCareLogs.length > 0 ? (
              <Card>
                <View style={styles.list}>
                  {waterCareLogs.map((w, idx) => (
                    <View
                      key={w.id}
                      style={[
                        styles.taskRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                      ]}
                    >
                      <Droplets size={16} color={palette.accent} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, { color: palette.text }]}>
                          {t.feed.careTypes[w.careType]}
                          {w.coopId && coopNameById.get(w.coopId)
                            ? ` · ${coopNameById.get(w.coopId)}`
                            : ""}
                        </Text>
                        <Text style={[styles.metaText, { color: palette.textMuted }]}>
                          {formatDateShort(w.loggedAt, locale)}
                          {w.loggedTime ? ` ${w.loggedTime}` : ""}
                          {w.notes ? ` · ${w.notes}` : ""}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </Card>
            ) : (
              <Card variant="muted">
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                  {t.feed.noWaterCare}
                </Text>
              </Card>
            )}
          </View>
        </>
      ) : null}

      {/* SEGMENT 4: INVENTORY MOVEMENTS */}
      {segment === "history" ? (
        movements.length > 0 ? (
          <Card>
            <View style={styles.list}>
              {movements.map((m, idx) => {
                const supply = supplyById.get(m.supplyId);
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.rowItem,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowTitle, { color: palette.text }]}>
                        {supply?.name ?? m.supplyId} ·{" "}
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}{" "}
                        {supply ? t.feed.units[supply.unit] : ""}
                      </Text>
                      <Text style={[styles.metaText, { color: palette.textMuted }]}>
                        {t.feed.movementTypes[m.movementType]} ·{" "}
                        {formatDateShort(m.occurredAt, locale)}
                        {m.totalCostCents > 0
                          ? ` · ${formatCents(m.totalCostCents, locale)}`
                          : ""}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.feed.noMovements}
            </Text>
          </Card>
        )
      ) : null}

      <SupplyFormModal
        visible={supplyModalOpen}
        initialSupply={editingSupply}
        errorMessage={formError}
        onSubmit={handleSaveSupply}
        onClose={() => {
          setSupplyModalOpen(false);
          setEditingSupply(null);
        }}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingSupply)}
        title={t.flock.actions.confirmDeleteTitle}
        message={t.feed.deleteSupplyConfirm}
        confirmLabel={t.flock.actions.delete}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleDeleteSupply}
        onCancel={() => setDeletingSupply(null)}
      />

      <StockActionModal
        visible={stockModalOpen}
        mode={stockActionMode}
        supply={selectedSupply}
        coops={coops}
        groups={groups}
        hens={hens}
        errorMessage={formError}
        onSubmit={handleStockAction}
        onClose={() => {
          setStockModalOpen(false);
          setSelectedSupply(null);
        }}
      />

      <WaterCareModal
        visible={waterModalOpen}
        coops={coops}
        errorMessage={formError}
        onSubmit={handleCreateWaterCare}
        onClose={() => setWaterModalOpen(false)}
      />

      <CareTaskModal
        visible={taskModalOpen}
        errorMessage={formError}
        onSubmit={handleCreateCareTask}
        onClose={() => setTaskModalOpen(false)}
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
  list: {
    gap: SPACING.md,
  },
  section: {
    gap: SPACING.sm,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  cardTitleWrap: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm + 2,
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  metaText: {
    fontSize: 12,
    marginTop: 2,
  },
  actionsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs + 2,
    marginTop: SPACING.md,
  },
  pillAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  rowItem: {
    paddingVertical: SPACING.sm + 2,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + 2,
    paddingVertical: SPACING.sm + 2,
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
  emptyText: {
    fontSize: 13,
    textAlign: "center",
  },
});
