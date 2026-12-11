import { useFocusEffect } from "expo-router";
import {
  CheckSquare,
  Edit3,
  HeartPulse,
  Pill,
  Plus,
  ShieldCheck,
  Square,
  Trash2,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ConfirmDeleteModal } from "../../components/flock/ConfirmDeleteModal";
import {
  HealthRecordFormModal,
  type HealthFormValues,
} from "../../components/health/HealthRecordFormModal";
import {
  MedicineKitModal,
  type KitFormValues,
} from "../../components/health/MedicineKitModal";
import { MedicineUsageModal } from "../../components/health/MedicineUsageModal";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { isoDateOffset } from "../../core/database/eggRepository";
import { flockRepository } from "../../core/database/flockRepository";
import {
  getKitItemAlert,
  healthRepository,
} from "../../core/database/healthRepository";
import type {
  Coop,
  FlockGroup,
  HealthRecord,
  HealthRecordStatus,
  HealthRecordType,
  Hen,
  MedicineKitItem,
  MedicineUsageLog,
  Reminder,
} from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { mapHealthError } from "../../core/utils/errorMessages";
import { formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

type HealthSegment = "records" | "treatments" | "prevention" | "kit";
type StatusFilter = "all" | HealthRecordStatus;

export default function HealthScreen() {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { refreshSummary } = useFlockApp();

  const [segment, setSegment] = useState<HealthSegment>("records");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [kitItems, setKitItems] = useState<MedicineKitItem[]>([]);
  const [usageLogs, setUsageLogs] = useState<MedicineUsageLog[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [coops, setCoops] = useState<Coop[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);

  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<HealthRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<HealthRecord | null>(null);

  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [editingKitItem, setEditingKitItem] = useState<MedicineKitItem | null>(null);
  const [deletingKitItem, setDeletingKitItem] = useState<MedicineKitItem | null>(null);
  const [usingKitItem, setUsingKitItem] = useState<MedicineKitItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [recList, kitList, usageList, remList, coopList, groupList, henList] =
      await Promise.all([
        healthRepository.listRecords(),
        healthRepository.listMedicineItems(),
        healthRepository.listMedicineUsage(),
        healthRepository.listHealthReminders(),
        flockRepository.listCoops(false),
        flockRepository.listGroups({ includeDemo: false }),
        flockRepository.listHens({ includeDemo: false }),
      ]);
    setRecords(recList);
    setKitItems(kitList);
    setUsageLogs(usageList);
    setReminders(remList);
    setCoops(coopList);
    setGroups(groupList);
    setHens(henList);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const targetLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of coops) map.set(`coop:${c.id}`, c.name);
    for (const g of groups) map.set(`group:${g.id}`, g.name);
    for (const h of hens) {
      map.set(`hen:${h.id}`, h.name ? `${h.name} (${h.ringCode})` : h.ringCode);
    }
    return map;
  }, [coops, groups, hens]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) =>
      statusFilter === "all" ? true : r.status === statusFilter
    );
  }, [records, statusFilter]);

  const treatmentRecords = useMemo(
    () => records.filter((r) => r.type === "treatment"),
    [records]
  );

  const preventionRecords = useMemo(
    () =>
      records.filter(
        (r) =>
          r.type === "vaccination" ||
          r.type === "deworming" ||
          r.type === "prevention"
      ),
    [records]
  );

  const soonEndDate = isoDateOffset(3);

  const defaultRecordType: HealthRecordType =
    segment === "treatments"
      ? "treatment"
      : segment === "prevention"
        ? "vaccination"
        : "illness";

  const handleSaveRecord = async (values: HealthFormValues) => {
    setFormError(null);
    try {
      if (editingRecord) {
        await healthRepository.updateRecord(editingRecord.id, values);
      } else {
        await healthRepository.createRecord(values);
      }
      setRecordModalOpen(false);
      setEditingRecord(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapHealthError(err, t.health.errors));
    }
  };

  const handleDeleteRecord = async () => {
    if (!deletingRecord) return;
    await healthRepository.deleteRecord(deletingRecord.id);
    setDeletingRecord(null);
    await loadData();
    await refreshSummary();
  };

  const handleSaveKitItem = async (values: KitFormValues) => {
    setFormError(null);
    try {
      if (editingKitItem) {
        await healthRepository.updateMedicineItem(editingKitItem.id, values);
      } else {
        await healthRepository.createMedicineItem(values);
      }
      setKitModalOpen(false);
      setEditingKitItem(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapHealthError(err, t.health.errors));
    }
  };

  const handleDeleteKitItem = async () => {
    if (!deletingKitItem) return;
    await healthRepository.deleteMedicineItem(deletingKitItem.id);
    setDeletingKitItem(null);
    await loadData();
    await refreshSummary();
  };

  const handleRecordUsage = async (
    quantityUsed: number,
    usedAt: string,
    notes: string
  ) => {
    if (!usingKitItem) return;
    setFormError(null);
    try {
      await healthRepository.recordMedicineUsage(
        usingKitItem.id,
        quantityUsed,
        usedAt,
        null,
        notes
      );
      setUsingKitItem(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapHealthError(err, t.health.errors));
    }
  };

  const handleToggleReminder = async (rem: Reminder) => {
    await healthRepository.toggleReminderCompleted(rem.id, !rem.isCompleted);
    await loadData();
  };

  const statusTone = (status: HealthRecordStatus) =>
    status === "active"
      ? ("danger" as const)
      : status === "monitoring"
        ? ("warning" as const)
        : ("accent" as const);

  const renderRecordCard = (item: HealthRecord) => {
    const targetName =
      targetLabelMap.get(`${item.targetType}:${item.targetId}`) ??
      t.health.targets[item.targetType];
    const endingSoon =
      item.type === "treatment" &&
      item.status !== "resolved" &&
      Boolean(item.endDate) &&
      (item.endDate as string) <= soonEndDate;

    return (
      <Card key={item.id}>
        <View style={styles.cardTop}>
          <View style={styles.cardTitleWrap}>
            <HeartPulse size={16} color={palette.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>
                {item.title}
              </Text>
              <Text style={[styles.metaText, { color: palette.textMuted }]}>
                {t.health.types[item.type]} · {targetName} ·{" "}
                {formatDateShort(item.recordedAt, locale)}
              </Text>
            </View>
          </View>
          <View style={styles.badgeCol}>
            <Badge
              label={t.health.statuses[item.status]}
              tone={statusTone(item.status)}
            />
            {endingSoon ? (
              <Badge label={t.health.endingSoonBadge} tone="warning" />
            ) : null}
          </View>
        </View>

        {item.symptoms ? (
          <Text style={[styles.detailLine, { color: palette.textSecondary }]}>
            {item.symptoms}
          </Text>
        ) : null}

        {item.medication ? (
          <Text style={[styles.detailLine, { color: palette.primary }]}>
            {item.medication}
            {item.dosage ? ` — ${item.dosage}` : ""}
          </Text>
        ) : null}

        {item.endDate ? (
          <Text style={[styles.metaText, { color: palette.textMuted }]}>
            {item.startDate ?? item.recordedAt} → {item.endDate}
          </Text>
        ) : null}

        {item.nextDueAt ? (
          <Text style={[styles.metaText, { color: palette.accent }]}>
            {t.health.form.nextDueAtLabel}: {formatDateShort(item.nextDueAt, locale)}
          </Text>
        ) : null}

        <View style={styles.cardActions}>
          <Pressable
            onPress={() => {
              setFormError(null);
              setEditingRecord(item);
              setRecordModalOpen(true);
            }}
            style={[
              styles.pillAction,
              { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
            ]}
          >
            <Edit3 size={13} color={palette.text} />
            <Text style={[styles.pillText, { color: palette.text }]}>
              {t.flock.actions.edit}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setDeletingRecord(item)}
            style={[
              styles.pillAction,
              { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
            ]}
          >
            <Trash2 size={13} color={palette.danger} />
          </Pressable>
        </View>
      </Card>
    );
  };

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: palette.text }]}>{t.health.title}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {t.health.subtitle}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            setFormError(null);
            if (segment === "kit") {
              setEditingKitItem(null);
              setKitModalOpen(true);
            } else {
              setEditingRecord(null);
              setRecordModalOpen(true);
            }
          }}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: palette.primary },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Plus size={18} color={palette.onPrimary} />
          <Text style={[styles.addButtonText, { color: palette.onPrimary }]}>
            {segment === "kit" ? t.health.newKitItem : t.health.newRecord}
          </Text>
        </Pressable>
      </View>

      {/* Segments */}
      <SegmentedControl<HealthSegment>
        value={segment}
        onChange={setSegment}
        options={[
          { value: "records", label: t.health.segments.records },
          { value: "treatments", label: t.health.segments.treatments },
          { value: "prevention", label: t.health.segments.prevention },
          { value: "kit", label: t.health.segments.kit },
        ]}
      />

      {/* SEGMENT 1: HEALTH RECORDS */}
      {segment === "records" ? (
        <>
          <View style={styles.filterRow}>
            {(["all", "active", "monitoring", "resolved"] as StatusFilter[]).map((st) => {
              const selected = statusFilter === st;
              return (
                <Pressable
                  key={st}
                  onPress={() => setStatusFilter(st)}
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
                    {t.health.statuses[st]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {filteredRecords.length > 0 ? (
            <View style={styles.list}>{filteredRecords.map(renderRecordCard)}</View>
          ) : (
            <Card variant="muted">
              <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                {t.health.noRecords}
              </Text>
            </Card>
          )}
        </>
      ) : null}

      {/* SEGMENT 2: TREATMENTS */}
      {segment === "treatments" ? (
        treatmentRecords.length > 0 ? (
          <View style={styles.list}>{treatmentRecords.map(renderRecordCard)}</View>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.health.noTreatments}
            </Text>
          </Card>
        )
      ) : null}

      {/* SEGMENT 3: PREVENTION & REMINDERS */}
      {segment === "prevention" ? (
        <>
          {reminders.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t.health.remindersTitle} />
              <Card>
                <View style={styles.remList}>
                  {reminders.map((rem, idx) => (
                    <Pressable
                      key={rem.id}
                      onPress={() => handleToggleReminder(rem)}
                      style={[
                        styles.remRow,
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
                            styles.remTitle,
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
                          {formatDateShort(rem.dueAt, locale)}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </Card>
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionHeader title={t.health.segments.prevention} />
            {preventionRecords.length > 0 ? (
              <View style={styles.list}>{preventionRecords.map(renderRecordCard)}</View>
            ) : (
              <Card variant="muted">
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                  {t.health.noPrevention}
                </Text>
              </Card>
            )}
          </View>
        </>
      ) : null}

      {/* SEGMENT 4: MEDICINE KIT */}
      {segment === "kit" ? (
        <>
          {kitItems.length > 0 ? (
            <View style={styles.list}>
              {kitItems.map((item) => {
                const alert = getKitItemAlert(item);
                const alertLabel =
                  alert === "expired"
                    ? t.health.kit.alerts.expired
                    : alert === "expiring_soon"
                      ? t.health.kit.alerts.expiringSoon
                      : alert === "out_of_stock"
                        ? t.health.kit.alerts.outOfStock
                        : alert === "low_stock"
                          ? t.health.kit.alerts.lowStock
                          : null;

                return (
                  <Card key={item.id}>
                    <View style={styles.cardTop}>
                      <View style={styles.cardTitleWrap}>
                        <Pill size={16} color={palette.primary} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.cardTitle, { color: palette.text }]}>
                            {item.name}
                          </Text>
                          <Text style={[styles.metaText, { color: palette.textMuted }]}>
                            {item.quantity} {t.health.kit.units[item.unit]}
                            {item.expiresAt
                              ? ` · ${formatDateShort(item.expiresAt, locale)}`
                              : ""}
                          </Text>
                        </View>
                      </View>
                      {alertLabel ? (
                        <Badge
                          label={alertLabel}
                          tone={
                            alert === "expired" || alert === "out_of_stock"
                              ? "danger"
                              : "warning"
                          }
                        />
                      ) : null}
                    </View>

                    <View style={styles.cardActions}>
                      <Pressable
                        onPress={() => {
                          setFormError(null);
                          setUsingKitItem(item);
                        }}
                        style={[
                          styles.pillAction,
                          {
                            backgroundColor: palette.primarySoft,
                            borderColor: palette.primary,
                          },
                        ]}
                      >
                        <ShieldCheck size={13} color={palette.primary} />
                        <Text style={[styles.pillText, { color: palette.primary }]}>
                          {t.health.useKitItem}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setFormError(null);
                          setEditingKitItem(item);
                          setKitModalOpen(true);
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
                        onPress={() => setDeletingKitItem(item)}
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
                {t.health.kit.noItems}
              </Text>
            </Card>
          )}

          {usageLogs.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t.health.kit.usageHistory} />
              <Card>
                <View style={styles.remList}>
                  {usageLogs.slice(0, 10).map((u, idx) => {
                    const item = kitItems.find((k) => k.id === u.itemId);
                    return (
                      <View
                        key={u.id}
                        style={[
                          styles.remRow,
                          idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.remTitle, { color: palette.text }]}>
                            {item?.name ?? u.itemId} (-{u.quantityUsed})
                          </Text>
                          <Text style={[styles.metaText, { color: palette.textMuted }]}>
                            {formatDateShort(u.usedAt, locale)}
                            {u.notes ? ` · ${u.notes}` : ""}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </Card>
            </View>
          ) : null}
        </>
      ) : null}

      <HealthRecordFormModal
        visible={recordModalOpen}
        initialRecord={editingRecord}
        defaultType={defaultRecordType}
        coops={coops}
        groups={groups}
        hens={hens}
        errorMessage={formError}
        onSubmit={handleSaveRecord}
        onClose={() => {
          setRecordModalOpen(false);
          setEditingRecord(null);
        }}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingRecord)}
        title={t.flock.actions.confirmDeleteTitle}
        message={t.health.deleteRecordConfirm}
        confirmLabel={t.flock.actions.delete}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleDeleteRecord}
        onCancel={() => setDeletingRecord(null)}
      />

      <MedicineKitModal
        visible={kitModalOpen}
        initialItem={editingKitItem}
        errorMessage={formError}
        onSubmit={handleSaveKitItem}
        onClose={() => {
          setKitModalOpen(false);
          setEditingKitItem(null);
        }}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingKitItem)}
        title={t.flock.actions.confirmDeleteTitle}
        message={t.health.deleteKitConfirm}
        confirmLabel={t.flock.actions.delete}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleDeleteKitItem}
        onCancel={() => setDeletingKitItem(null)}
      />

      <MedicineUsageModal
        visible={Boolean(usingKitItem)}
        item={usingKitItem}
        errorMessage={formError}
        onSubmit={handleRecordUsage}
        onClose={() => setUsingKitItem(null)}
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
  badgeCol: {
    alignItems: "flex-end",
    gap: 4,
  },
  detailLine: {
    fontSize: 13,
    marginTop: SPACING.sm,
    lineHeight: 18,
  },
  cardActions: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  pillAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  emptyText: {
    fontSize: 13,
    textAlign: "center",
  },
  remList: {
    gap: 0,
  },
  remRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + 2,
    paddingVertical: SPACING.sm + 2,
  },
  remTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
});
