import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertTriangle,
  ArrowLeft,
  Bird,
  ChevronRight,
  Edit3,
  HeartPulse,
  History,
  MapPin,
  Plus,
  Trash2,
  Users,
} from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { ConfirmDeleteModal } from "../../components/flock/ConfirmDeleteModal";
import {
  CoopFormModal,
  type CoopFormValues,
} from "../../components/flock/CoopFormModal";
import {
  GroupFormModal,
  type GroupFormValues,
} from "../../components/flock/GroupFormModal";
import { HenFormModal, type HenFormValues } from "../../components/flock/HenFormModal";
import { LossFormModal } from "../../components/flock/LossFormModal";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { flockRepository, isDemoId } from "../../core/database/flockRepository";
import { healthRepository } from "../../core/database/healthRepository";
import type {
  Coop,
  FlockGroup,
  FlockHistoryEntry,
  HealthRecord,
  Hen,
  LossReason,
  ManagementMode,
} from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { mapRepositoryError } from "../../core/utils/errorMessages";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export default function CoopDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const { refreshSummary } = useFlockApp();

  const [coop, setCoop] = useState<Coop | null>(null);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);
  const [history, setHistory] = useState<FlockHistoryEntry[]>([]);
  const [coopHealth, setCoopHealth] = useState<HealthRecord[]>([]);
  const [allCoops, setAllCoops] = useState<Coop[]>([]);

  const [editCoopOpen, setEditCoopOpen] = useState(false);
  const [deleteCoopOpen, setDeleteCoopOpen] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<FlockGroup | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<FlockGroup | null>(null);
  const [lossGroup, setLossGroup] = useState<FlockGroup | null>(null);
  const [henModalOpen, setHenModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isDemo = id ? isDemoId(id) : false;

  const loadData = useCallback(async () => {
    if (!id) return;
    const [c, g, h, hist, coopsList, healthList] = await Promise.all([
      flockRepository.getCoopById(id),
      flockRepository.listGroups({ coopId: id, includeDemo: isDemoId(id) }),
      flockRepository.listHens({ coopId: id, includeDemo: isDemoId(id) }),
      flockRepository.listHistory({ coopId: id }),
      flockRepository.listCoops(false),
      healthRepository.listRecords({ targetType: "coop", targetId: id }),
    ]);
    setCoop(c);
    setGroups(g);
    setHens(h);
    setHistory(hist);
    setAllCoops(coopsList);
    setCoopHealth(healthList);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  if (!coop) {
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

  const groupBirds = groups.reduce((acc, g) => acc + g.birdCount, 0);
  const activeHens = hens.filter(
    (h) => h.status === "active" || h.status === "sick"
  ).length;
  const effectiveBirds =
    coop.managementMode === "group"
      ? groupBirds
      : coop.managementMode === "individual"
        ? activeHens
        : Math.max(groupBirds, activeHens);

  const handleModeChange = async (mode: ManagementMode) => {
    if (isDemo) return;
    await flockRepository.changeCoopMode(coop.id, mode);
    await loadData();
  };

  const handleUpdateCoop = async (values: CoopFormValues) => {
    setFormError(null);
    try {
      await flockRepository.updateCoop(coop.id, values);
      setEditCoopOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const handleDeleteCoop = async () => {
    await flockRepository.deleteCoop(coop.id);
    setDeleteCoopOpen(false);
    await refreshSummary();
    router.back();
  };

  const handleSaveGroup = async (values: GroupFormValues) => {
    setFormError(null);
    try {
      if (editingGroup) {
        await flockRepository.updateGroup(editingGroup.id, values);
      } else {
        await flockRepository.createGroup({ ...values, coopId: coop.id });
      }
      setGroupModalOpen(false);
      setEditingGroup(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const handleDeleteGroup = async () => {
    if (!deletingGroup) return;
    await flockRepository.deleteGroup(deletingGroup.id);
    setDeletingGroup(null);
    await loadData();
    await refreshSummary();
  };

  const handleRecordLoss = async (count: number, reason: LossReason, notes: string) => {
    if (!lossGroup) return;
    setFormError(null);
    try {
      await flockRepository.recordGroupLoss(lossGroup.id, count, reason, notes);
      setLossGroup(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const handleCreateHen = async (values: HenFormValues) => {
    setFormError(null);
    try {
      await flockRepository.createHen(values);
      setHenModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const showGroups =
    coop.managementMode === "group" ||
    coop.managementMode === "hybrid" ||
    groups.length > 0;
  const showHens =
    coop.managementMode === "individual" ||
    coop.managementMode === "hybrid" ||
    hens.length > 0;

  return (
    <ScreenContainer>
      {/* Top Bar */}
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
                setEditCoopOpen(true);
              }}
              style={[
                styles.iconAction,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Edit3 size={16} color={palette.primary} />
            </Pressable>
            <Pressable
              onPress={() => setDeleteCoopOpen(true)}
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

      {/* Coop Summary Card */}
      <Card>
        <Text style={[styles.coopTitle, { color: palette.text }]}>{coop.name}</Text>
        {coop.locationNote ? (
          <View style={styles.metaRow}>
            <MapPin size={14} color={palette.textMuted} />
            <Text style={[styles.metaText, { color: palette.textMuted }]}>
              {coop.locationNote}
            </Text>
          </View>
        ) : null}
        {coop.notes ? (
          <Text style={[styles.notes, { color: palette.textSecondary }]}>{coop.notes}</Text>
        ) : null}

        <View style={[styles.divider, { backgroundColor: palette.border }]} />

        <View style={styles.statsRow}>
          <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
            {effectiveBirds} / {coop.capacity} {t.flock.coopBirdsCount}
          </Text>
          <Text style={[styles.statLabel, { color: palette.textMuted }]}>
            {groups.length} {t.flock.groupsSegment.toLowerCase()} · {hens.length}{" "}
            {t.flock.hensSegment.toLowerCase()}
          </Text>
        </View>
      </Card>

      {isDemo ? (
        <Card variant="muted">
          <Text style={[styles.hintText, { color: palette.textSecondary }]}>
            {t.flock.demoReadOnlyHint}
          </Text>
        </Card>
      ) : null}

      {/* Management Mode Switcher */}
      <View style={styles.section}>
        <SectionHeader title={t.flock.coopModeLabel} />
        <Card>
          <SegmentedControl<ManagementMode>
            value={coop.managementMode}
            onChange={handleModeChange}
            options={[
              { value: "group", label: t.settings.modeGroup },
              { value: "individual", label: t.settings.modeIndividual },
              { value: "hybrid", label: t.settings.modeHybrid },
            ]}
          />
          <Text style={[styles.modeHint, { color: palette.textMuted }]}>
            {t.flock.modeSwitchNote}
          </Text>
        </Card>
      </View>

      {/* Groups Section */}
      {showGroups ? (
        <View style={styles.section}>
          <SectionHeader
            title={t.flock.groupsSegment}
            right={
              !isDemo ? (
                <Pressable
                  onPress={() => {
                    setFormError(null);
                    setEditingGroup(null);
                    setGroupModalOpen(true);
                  }}
                  style={[styles.smallAdd, { backgroundColor: palette.primary }]}
                >
                  <Plus size={14} color={palette.onPrimary} />
                  <Text style={[styles.smallAddText, { color: palette.onPrimary }]}>
                    {t.flock.newGroup}
                  </Text>
                </Pressable>
              ) : undefined
            }
          />
          {groups.length > 0 ? (
            <View style={styles.list}>
              {groups.map((g) => (
                <Card key={g.id}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemLeft}>
                      <Users size={16} color={palette.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.itemTitle, { color: palette.text }]}>
                          {g.name}
                        </Text>
                        <Text style={[styles.itemSub, { color: palette.textMuted }]}>
                          {g.breed} · {t.flock.purposes[g.purpose]} · {g.acquiredAt}
                        </Text>
                      </View>
                    </View>
                    <Badge
                      label={`${g.birdCount} ${t.flock.coopBirdsCount}`}
                      tone="accent"
                    />
                  </View>

                  {!isDemo ? (
                    <View style={styles.groupActions}>
                      <Pressable
                        onPress={() => {
                          setFormError(null);
                          setEditingGroup(g);
                          setGroupModalOpen(true);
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
                        <Text style={[styles.pillActionText, { color: palette.text }]}>
                          {t.flock.actions.edit}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setFormError(null);
                          setLossGroup(g);
                        }}
                        style={[
                          styles.pillAction,
                          {
                            backgroundColor: palette.warningSoft,
                            borderColor: palette.warning,
                          },
                        ]}
                      >
                        <AlertTriangle size={13} color={palette.warning} />
                        <Text style={[styles.pillActionText, { color: palette.warning }]}>
                          {t.flock.recordLoss}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setDeletingGroup(g)}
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
                  ) : null}
                </Card>
              ))}
            </View>
          ) : (
            <Card variant="muted">
              <Text style={[styles.hintText, { color: palette.textMuted }]}>
                {t.flock.noGroups}
              </Text>
            </Card>
          )}
        </View>
      ) : null}

      {/* Individual Hens Section */}
      {showHens ? (
        <View style={styles.section}>
          <SectionHeader
            title={t.flock.hensSegment}
            right={
              !isDemo ? (
                <Pressable
                  onPress={() => {
                    setFormError(null);
                    setHenModalOpen(true);
                  }}
                  style={[styles.smallAdd, { backgroundColor: palette.primary }]}
                >
                  <Plus size={14} color={palette.onPrimary} />
                  <Text style={[styles.smallAddText, { color: palette.onPrimary }]}>
                    {t.flock.newHen}
                  </Text>
                </Pressable>
              ) : undefined
            }
          />
          {hens.length > 0 ? (
            <View style={styles.list}>
              {hens.map((h) => (
                <Pressable key={h.id} onPress={() => router.push(`/hens/${h.id}`)}>
                  <Card>
                    <View style={styles.itemHeader}>
                      <View style={styles.itemLeft}>
                        {h.photoUri ? (
                          <Image source={{ uri: h.photoUri }} style={styles.avatar} />
                        ) : (
                          <Bird size={16} color={palette.primary} />
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemTitle, { color: palette.text }]}>
                            {h.name ? `${h.name} (${h.ringCode})` : h.ringCode}
                          </Text>
                          <Text style={[styles.itemSub, { color: palette.textMuted }]}>
                            {h.breed}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.henRight}>
                        <Badge
                          label={t.flock.henStatuses[h.status]}
                          tone={h.status === "active" ? "accent" : "warning"}
                        />
                        <ChevronRight size={16} color={palette.textMuted} />
                      </View>
                    </View>
                  </Card>
                </Pressable>
              ))}
            </View>
          ) : (
            <Card variant="muted">
              <Text style={[styles.hintText, { color: palette.textMuted }]}>
                {t.flock.noHens}
              </Text>
            </Card>
          )}
        </View>
      ) : null}

      {/* Coop Health History */}
      {!isDemo ? (
        <View style={styles.section}>
          <SectionHeader title={t.flock.healthHistoryTitle} />
          <Card>
            {coopHealth.length > 0 ? (
              <View style={styles.historyList}>
                {coopHealth.slice(0, 10).map((item, idx) => (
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
                        {t.health.types[item.type]} · {item.recordedAt}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.hintText, { color: palette.textMuted }]}>
                {t.health.noRecords}
              </Text>
            )}
          </Card>
        </View>
      ) : null}

      {/* Coop History */}
      <View style={styles.section}>
        <SectionHeader title={t.flock.historyTitle} />
        <Card>
          {history.length > 0 ? (
            <View style={styles.historyList}>
              {history.slice(0, 15).map((item, idx) => (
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
            <Text style={[styles.hintText, { color: palette.textMuted }]}>
              {t.flock.noHistory}
            </Text>
          )}
        </Card>
      </View>

      <CoopFormModal
        visible={editCoopOpen}
        initialCoop={coop}
        defaultMode={coop.managementMode}
        errorMessage={formError}
        onSubmit={handleUpdateCoop}
        onClose={() => setEditCoopOpen(false)}
      />

      <ConfirmDeleteModal
        visible={deleteCoopOpen}
        title={t.flock.actions.confirmDeleteTitle}
        message={t.flock.deleteCoopConfirm}
        confirmLabel={t.flock.actions.delete}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleDeleteCoop}
        onCancel={() => setDeleteCoopOpen(false)}
      />

      <GroupFormModal
        visible={groupModalOpen}
        initialGroup={editingGroup}
        errorMessage={formError}
        onSubmit={handleSaveGroup}
        onClose={() => {
          setGroupModalOpen(false);
          setEditingGroup(null);
        }}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingGroup)}
        title={t.flock.actions.confirmDeleteTitle}
        message={t.flock.deleteGroupConfirm}
        confirmLabel={t.flock.actions.delete}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleDeleteGroup}
        onCancel={() => setDeletingGroup(null)}
      />

      <LossFormModal
        visible={Boolean(lossGroup)}
        groupName={lossGroup?.name ?? ""}
        errorMessage={formError}
        onSubmit={handleRecordLoss}
        onClose={() => setLossGroup(null)}
      />

      <HenFormModal
        visible={henModalOpen}
        coops={allCoops}
        groups={groups}
        defaultCoopId={coop.id}
        errorMessage={formError}
        onSubmit={handleCreateHen}
        onClose={() => setHenModalOpen(false)}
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
  coopTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  metaText: {
    fontSize: 13,
  },
  notes: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: SPACING.sm,
  },
  divider: {
    height: 1,
    marginVertical: SPACING.md,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  statLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  hintText: {
    fontSize: 13,
    lineHeight: 19,
  },
  section: {
    gap: SPACING.sm,
  },
  modeHint: {
    fontSize: 12,
    marginTop: SPACING.sm,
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
  list: {
    gap: SPACING.sm + 2,
  },
  itemHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  itemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + 2,
    flex: 1,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  itemSub: {
    fontSize: 12,
    marginTop: 2,
  },
  henRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  groupActions: {
    flexDirection: "row",
    flexWrap: "wrap",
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
  pillActionText: {
    fontSize: 12,
    fontWeight: "700",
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
});
