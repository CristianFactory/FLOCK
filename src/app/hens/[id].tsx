import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Bird, Edit3, Egg, HeartPulse, History, Plus, Trash2 } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import {
  CollectionFormModal,
  type CollectionFormValues,
} from "../../components/eggs/CollectionFormModal";
import { ConfirmDeleteModal } from "../../components/flock/ConfirmDeleteModal";
import { HenFormModal, type HenFormValues } from "../../components/flock/HenFormModal";
import {
  HealthRecordFormModal,
  type HealthFormValues,
} from "../../components/health/HealthRecordFormModal";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { eggRepository } from "../../core/database/eggRepository";
import { flockRepository, isDemoId } from "../../core/database/flockRepository";
import { healthRepository } from "../../core/database/healthRepository";
import type {
  Coop,
  EggCollection,
  FlockGroup,
  FlockHistoryEntry,
  HealthRecord,
  Hen,
} from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { mapEggError, mapHealthError, mapRepositoryError } from "../../core/utils/errorMessages";
import { formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export default function HenDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { refreshSummary } = useFlockApp();

  const [hen, setHen] = useState<Hen | null>(null);
  const [coop, setCoop] = useState<Coop | null>(null);
  const [group, setGroup] = useState<FlockGroup | null>(null);
  const [allCoops, setAllCoops] = useState<Coop[]>([]);
  const [allGroups, setAllGroups] = useState<FlockGroup[]>([]);
  const [history, setHistory] = useState<FlockHistoryEntry[]>([]);
  const [henEggs, setHenEggs] = useState<EggCollection[]>([]);
  const [henHealth, setHenHealth] = useState<HealthRecord[]>([]);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [eggModalOpen, setEggModalOpen] = useState(false);
  const [healthModalOpen, setHealthModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isDemo = id ? isDemoId(id) : false;

  const loadData = useCallback(async () => {
    if (!id) return;
    const h = await flockRepository.getHenById(id);
    setHen(h);
    if (!h) return;

    const [c, g, coopsList, groupsList, hist, eggsList, healthList] = await Promise.all([
      flockRepository.getCoopById(h.coopId),
      h.groupId ? flockRepository.getGroupById(h.groupId) : Promise.resolve(null),
      flockRepository.listCoops(false),
      flockRepository.listGroups({ includeDemo: false }),
      flockRepository.listHistory({ entityType: "hen", entityId: h.id }),
      eggRepository.listCollections({ henId: h.id, includeDemo: false }),
      healthRepository.listRecords({ targetType: "hen", targetId: h.id }),
    ]);
    setCoop(c);
    setGroup(g);
    setAllCoops(coopsList);
    setAllGroups(groupsList);
    setHistory(hist);
    setHenEggs(eggsList);
    setHenHealth(healthList);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  if (!hen) {
    return (
      <ScreenContainer>
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <ArrowLeft size={18} color={palette.primary} />
          <Text style={[styles.backText, { color: palette.primary }]}>
            {t.flock.actions.back}
          </Text>
        </Pressable>
        <Card variant="muted">
          <Text style={{ color: palette.textMuted }}>{t.common.emptyState}</Text>
        </Card>
      </ScreenContainer>
    );
  }

  const handleUpdate = async (values: HenFormValues) => {
    setFormError(null);
    try {
      await flockRepository.updateHen(hen.id, values);
      setEditOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const handleDelete = async () => {
    await flockRepository.deleteHen(hen.id);
    setDeleteOpen(false);
    await refreshSummary();
    router.back();
  };

  const handleCreateHenEgg = async (values: CollectionFormValues) => {
    setFormError(null);
    try {
      await eggRepository.createCollection({
        ...values,
        coopId: hen.coopId,
        groupId: hen.groupId ?? null,
        henId: hen.id,
      });
      setEggModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleCreateHenHealth = async (values: HealthFormValues) => {
    setFormError(null);
    try {
      await healthRepository.createRecord({
        ...values,
        targetType: "hen",
        targetId: hen.id,
      });
      setHealthModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapHealthError(err, t.health.errors));
    }
  };

  const supportsIndividualLaying = coop?.managementMode !== "group";
  const totalHenEggs = henEggs.reduce((acc, e) => acc + e.quantity, 0);

  return (
    <ScreenContainer>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <ArrowLeft size={18} color={palette.primary} />
          <Text style={[styles.backText, { color: palette.primary }]}>
            {t.flock.actions.back}
          </Text>
        </Pressable>
        {!isDemo ? (
          <View style={styles.topActions}>
            <Pressable
              onPress={() => {
                setFormError(null);
                setEditOpen(true);
              }}
              style={[
                styles.iconAction,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Edit3 size={16} color={palette.primary} />
            </Pressable>
            <Pressable
              onPress={() => setDeleteOpen(true)}
              style={[
                styles.iconAction,
                { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
              ]}
            >
              <Trash2 size={16} color={palette.danger} />
            </Pressable>
          </View>
        ) : (
          <Badge label={t.common.demoBadge} tone="warning" />
        )}
      </View>

      {/* Profile Header Card */}
      <Card>
        <View style={styles.profileRow}>
          {hen.photoUri ? (
            <Image source={{ uri: hen.photoUri }} style={styles.photo} />
          ) : (
            <View
              style={[
                styles.photoFallback,
                { backgroundColor: palette.primarySoft },
              ]}
            >
              <Bird size={30} color={palette.primary} />
            </View>
          )}
          <View style={styles.profileInfo}>
            <View style={styles.badgeRow}>
              <Badge label={hen.ringCode} tone="primary" />
              <Badge
                label={t.flock.henStatuses[hen.status]}
                tone={hen.status === "active" ? "accent" : "warning"}
              />
            </View>
            <Text style={[styles.henName, { color: palette.text }]}>
              {hen.name || hen.ringCode}
            </Text>
            <Text style={[styles.henBreed, { color: palette.textMuted }]}>
              {hen.breed} · {t.flock.sexes[hen.sex]}
            </Text>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: palette.border }]} />

        <View style={styles.detailsGrid}>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, { color: palette.textMuted }]}>
              {t.flock.henCoopLabel}
            </Text>
            <Text style={[styles.detailValue, { color: palette.text }]}>
              {coop?.name ?? "—"}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, { color: palette.textMuted }]}>
              {t.flock.henGroupLabel}
            </Text>
            <Text style={[styles.detailValue, { color: palette.text }]}>
              {group?.name ?? t.flock.henNoGroup}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, { color: palette.textMuted }]}>
              {t.flock.henAgeMonthsLabel}
            </Text>
            <Text style={[styles.detailValue, { color: palette.text }]}>
              {hen.approxAgeMonths !== null && hen.approxAgeMonths !== undefined
                ? String(hen.approxAgeMonths)
                : hen.hatchDate ?? "—"}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, { color: palette.textMuted }]}>
              {t.flock.henAcquiredLabel}
            </Text>
            <Text style={[styles.detailValue, { color: palette.text }]}>
              {hen.acquiredAt ?? "—"}
            </Text>
          </View>
        </View>

        {hen.notes ? (
          <>
            <View style={[styles.divider, { backgroundColor: palette.border }]} />
            <Text style={[styles.detailLabel, { color: palette.textMuted }]}>
              {t.flock.henNotesLabel}
            </Text>
            <Text style={[styles.notesText, { color: palette.textSecondary }]}>
              {hen.notes}
            </Text>
          </>
        ) : null}
      </Card>

      {/* Individual Laying History */}
      <View style={styles.section}>
        <SectionHeader
          title={t.flock.layingHistoryTitle}
          right={
            supportsIndividualLaying && !isDemo ? (
              <Pressable
                onPress={() => {
                  setFormError(null);
                  setEggModalOpen(true);
                }}
                style={[styles.smallAdd, { backgroundColor: palette.primary }]}
              >
                <Plus size={14} color={palette.onPrimary} />
                <Text style={[styles.smallAddText, { color: palette.onPrimary }]}>
                  {t.eggs.henSection.registerHenEgg}
                </Text>
              </Pressable>
            ) : undefined
          }
        />
        {!supportsIndividualLaying ? (
          <Card variant="muted">
            <View style={styles.futureRow}>
              <Egg size={18} color={palette.textMuted} />
              <Text style={[styles.futureText, { color: palette.textSecondary }]}>
                {t.eggs.henSection.groupModeNotice}
              </Text>
            </View>
          </Card>
        ) : (
          <Card>
            {henEggs.length > 0 ? (
              <View style={styles.historyList}>
                <Text style={[styles.totalEggs, { color: palette.primary }]}>
                  {t.eggs.henSection.totalRecorded}: {totalHenEggs} {t.common.eggsUnit}
                </Text>
                {henEggs.slice(0, 10).map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.historyRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                    ]}
                  >
                    <Egg size={14} color={palette.accent} />
                    <Text style={[styles.historySummary, { color: palette.text }]}>
                      {item.quantity} {t.common.eggsUnit} ·{" "}
                      {formatDateShort(item.collectedAt, locale)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.futureText, { color: palette.textMuted }]}>
                {t.eggs.henSection.noHenEggs}
              </Text>
            )}
          </Card>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader
          title={t.flock.healthHistoryTitle}
          right={
            !isDemo ? (
              <Pressable
                onPress={() => {
                  setFormError(null);
                  setHealthModalOpen(true);
                }}
                style={[styles.smallAdd, { backgroundColor: palette.primary }]}
              >
                <Plus size={14} color={palette.onPrimary} />
                <Text style={[styles.smallAddText, { color: palette.onPrimary }]}>
                  {t.health.newRecord}
                </Text>
              </Pressable>
            ) : undefined
          }
        />
        <Card>
          {henHealth.length > 0 ? (
            <View style={styles.historyList}>
              {henHealth.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.historyRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                  ]}
                >
                  <HeartPulse size={14} color={palette.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.historySummary, { color: palette.text }]}>
                      {item.title} · {t.health.statuses[item.status]}
                    </Text>
                    <Text style={[styles.historyDate, { color: palette.textMuted }]}>
                      {t.health.types[item.type]} · {formatDateShort(item.recordedAt, locale)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.futureText, { color: palette.textMuted }]}>
              {t.health.noRecords}
            </Text>
          )}
        </Card>
      </View>

      {/* Hen Activity History */}
      <View style={styles.section}>
        <SectionHeader title={t.flock.historyTitle} />
        <Card>
          {history.length > 0 ? (
            <View style={styles.historyList}>
              {history.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.historyRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                  ]}
                >
                  <History size={14} color={palette.textMuted} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.historySummary, { color: palette.text }]}>
                      {item.summary}
                    </Text>
                    <Text style={[styles.historyDate, { color: palette.textMuted }]}>
                      {item.eventType} · {item.createdAt.slice(0, 10)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.futureText, { color: palette.textMuted }]}>
              {t.flock.noHistory}
            </Text>
          )}
        </Card>
      </View>

      <HenFormModal
        visible={editOpen}
        initialHen={hen}
        coops={allCoops}
        groups={allGroups}
        errorMessage={formError}
        onSubmit={handleUpdate}
        onClose={() => setEditOpen(false)}
      />

      <ConfirmDeleteModal
        visible={deleteOpen}
        title={t.flock.actions.confirmDeleteTitle}
        message={t.flock.deleteHenConfirm}
        confirmLabel={t.flock.actions.delete}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />

      <CollectionFormModal
        visible={eggModalOpen}
        defaultCoopId={hen.coopId}
        defaultHenId={hen.id}
        coops={allCoops}
        groups={allGroups}
        errorMessage={formError}
        onSubmit={handleCreateHenEgg}
        onClose={() => setEggModalOpen(false)}
      />

      <HealthRecordFormModal
        visible={healthModalOpen}
        defaultTargetType="hen"
        defaultTargetId={hen.id}
        coops={allCoops}
        groups={allGroups}
        hens={[hen]}
        errorMessage={formError}
        onSubmit={handleCreateHenHealth}
        onClose={() => setHealthModalOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: SPACING.xs,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  backText: {
    fontSize: 15,
    fontWeight: "700",
  },
  topActions: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  iconAction: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.lg,
  },
  photo: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.lg,
  },
  photoFallback: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  profileInfo: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: "row",
    gap: SPACING.xs + 2,
  },
  henName: {
    fontSize: 20,
    fontWeight: "800",
  },
  henBreed: {
    fontSize: 13,
  },
  divider: {
    height: 1,
    marginVertical: SPACING.md,
  },
  detailsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: SPACING.md,
    columnGap: SPACING.lg,
  },
  detailItem: {
    width: "45%",
    minWidth: 130,
    gap: 2,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "700",
  },
  notesText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
  section: {
    gap: SPACING.sm,
  },
  futureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + 2,
  },
  futureText: {
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  historyList: {
    gap: 0,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
  },
  historySummary: {
    fontSize: 13,
    fontWeight: "600",
  },
  historyDate: {
    fontSize: 11,
    marginTop: 2,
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
  totalEggs: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: SPACING.xs,
  },
});
