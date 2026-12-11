import { useFocusEffect, useRouter } from "expo-router";
import { Bird, ChevronRight, Home, MapPin, Plus, Search, Users } from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  CoopFormModal,
  type CoopFormValues,
} from "../../components/flock/CoopFormModal";
import { HenFormModal, type HenFormValues } from "../../components/flock/HenFormModal";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import {
  flockRepository,
  isDemoId,
  type CoopStats,
} from "../../core/database/flockRepository";
import type { FlockGroup, Hen, HenStatus } from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { mapRepositoryError } from "../../core/utils/errorMessages";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

type FlockSegment = "coops" | "groups" | "hens";
type StatusFilter = "all" | HenStatus;

export default function CoopsScreen() {
  const router = useRouter();
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const { settings, refreshSummary } = useFlockApp();

  const [segment, setSegment] = useState<FlockSegment>("coops");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [coopStats, setCoopStats] = useState<CoopStats[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);

  const [coopModalOpen, setCoopModalOpen] = useState(false);
  const [henModalOpen, setHenModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const includeDemo = settings.demoDataEnabled;
    const [stats, groupList, henList] = await Promise.all([
      flockRepository.listCoopStats(includeDemo),
      flockRepository.listGroups({ includeDemo }),
      flockRepository.listHens({ includeDemo }),
    ]);
    setCoopStats(stats);
    setGroups(groupList);
    setHens(henList);
  }, [settings.demoDataEnabled]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const realCoops = useMemo(
    () => coopStats.map((s) => s.coop).filter((c) => !isDemoId(c.id)),
    [coopStats]
  );

  const query = searchQuery.trim().toLowerCase();

  const filteredCoops = useMemo(() => {
    if (!query) return coopStats;
    return coopStats.filter(
      (s) =>
        s.coop.name.toLowerCase().includes(query) ||
        (s.coop.locationNote ?? "").toLowerCase().includes(query)
    );
  }, [coopStats, query]);

  const filteredGroups = useMemo(() => {
    if (!query) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(query) || g.breed.toLowerCase().includes(query)
    );
  }, [groups, query]);

  const filteredHens = useMemo(() => {
    return hens.filter((h) => {
      if (statusFilter !== "all" && h.status !== statusFilter) return false;
      if (!query) return true;
      return (
        h.ringCode.toLowerCase().includes(query) ||
        (h.name ?? "").toLowerCase().includes(query) ||
        h.breed.toLowerCase().includes(query)
      );
    });
  }, [hens, statusFilter, query]);

  const handleCreateCoop = async (values: CoopFormValues) => {
    setFormError(null);
    try {
      await flockRepository.createCoop(values);
      setCoopModalOpen(false);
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

  const modeLabel = (mode: CoopStats["coop"]["managementMode"]) =>
    mode === "group"
      ? t.settings.modeGroup
      : mode === "individual"
        ? t.settings.modeIndividual
        : t.settings.modeHybrid;

  const statusTone = (status: HenStatus) => {
    switch (status) {
      case "active":
        return "accent" as const;
      case "sick":
        return "warning" as const;
      case "deceased":
        return "danger" as const;
      case "sold":
        return "neutral" as const;
    }
  };

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: palette.text }]}>{t.flock.title}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {t.flock.subtitle}
          </Text>
        </View>
        {segment !== "groups" ? (
          <Pressable
            onPress={() => {
              setFormError(null);
              if (segment === "coops") {
                setCoopModalOpen(true);
              } else if (realCoops.length > 0) {
                setHenModalOpen(true);
              } else {
                setCoopModalOpen(true);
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
              {segment === "hens" && realCoops.length > 0
                ? t.flock.newHen
                : t.flock.newCoop}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Segment Switcher */}
      <SegmentedControl<FlockSegment>
        value={segment}
        onChange={setSegment}
        options={[
          { value: "coops", label: t.flock.coopsSegment },
          { value: "groups", label: t.flock.groupsSegment },
          { value: "hens", label: t.flock.hensSegment },
        ]}
      />

      {/* Search */}
      <View
        style={[
          styles.searchBox,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Search size={16} color={palette.textMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t.flock.searchPlaceholder}
          placeholderTextColor={palette.textMuted}
          style={[styles.searchInput, { color: palette.text }]}
        />
      </View>

      {/* Hen status filters */}
      {segment === "hens" ? (
        <View style={styles.filterRow}>
          {(["all", "active", "sick", "deceased", "sold"] as StatusFilter[]).map((st) => {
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
                  {t.flock.henStatuses[st]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Coops List */}
      {segment === "coops" ? (
        filteredCoops.length > 0 ? (
          <View style={styles.list}>
            {filteredCoops.map(({ coop, effectiveBirdCount, groupsCount }) => {
              const demo = isDemoId(coop.id);
              const pct = Math.min(
                100,
                Math.round((effectiveBirdCount / Math.max(1, coop.capacity)) * 100)
              );
              return (
                <Pressable
                  key={coop.id}
                  onPress={() => router.push(`/coops/${coop.id}`)}
                >
                  <Card>
                    <View style={styles.cardTop}>
                      <View style={styles.cardTitleWrap}>
                        <View
                          style={[
                            styles.iconBox,
                            { backgroundColor: palette.primarySoft },
                          ]}
                        >
                          <Home size={18} color={palette.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.cardTitle, { color: palette.text }]}>
                            {coop.name}
                          </Text>
                          {coop.locationNote ? (
                            <View style={styles.metaRow}>
                              <MapPin size={12} color={palette.textMuted} />
                              <Text style={[styles.metaText, { color: palette.textMuted }]}>
                                {coop.locationNote}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                      <View style={styles.rightBadges}>
                        {demo ? <Badge label={t.common.demoBadge} tone="warning" /> : null}
                        <Badge label={modeLabel(coop.managementMode)} tone="primary" />
                        <ChevronRight size={18} color={palette.textMuted} />
                      </View>
                    </View>

                    <View style={styles.capacityRow}>
                      <Text style={[styles.capacityText, { color: palette.textSecondary }]}>
                        {effectiveBirdCount} / {coop.capacity} {t.flock.coopBirdsCount}
                      </Text>
                      <Text style={[styles.capacityText, { color: palette.textMuted }]}>
                        {groupsCount} {t.flock.groupsSegment.toLowerCase()}
                      </Text>
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: palette.surfaceMuted }]}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${pct}%`, backgroundColor: palette.accent },
                        ]}
                      />
                    </View>
                  </Card>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.flock.noCoops}
            </Text>
          </Card>
        )
      ) : null}

      {/* Groups List */}
      {segment === "groups" ? (
        filteredGroups.length > 0 ? (
          <View style={styles.list}>
            {filteredGroups.map((g) => {
              const demo = isDemoId(g.id);
              return (
                <Pressable
                  key={g.id}
                  onPress={() => router.push(`/coops/${g.coopId}`)}
                >
                  <Card>
                    <View style={styles.cardTop}>
                      <View style={styles.cardTitleWrap}>
                        <View
                          style={[
                            styles.iconBox,
                            { backgroundColor: palette.primarySoft },
                          ]}
                        >
                          <Users size={18} color={palette.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.cardTitle, { color: palette.text }]}>
                            {g.name}
                          </Text>
                          <Text style={[styles.metaText, { color: palette.textMuted }]}>
                            {g.breed} · {t.flock.purposes[g.purpose]}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.rightBadges}>
                        {demo ? <Badge label={t.common.demoBadge} tone="warning" /> : null}
                        <Badge
                          label={`${g.birdCount} ${t.flock.coopBirdsCount}`}
                          tone="accent"
                        />
                        <ChevronRight size={18} color={palette.textMuted} />
                      </View>
                    </View>
                  </Card>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.flock.noGroups}
            </Text>
          </Card>
        )
      ) : null}

      {/* Hens List */}
      {segment === "hens" ? (
        filteredHens.length > 0 ? (
          <View style={styles.list}>
            {filteredHens.map((h) => {
              const demo = isDemoId(h.id);
              return (
                <Pressable key={h.id} onPress={() => router.push(`/hens/${h.id}`)}>
                  <Card>
                    <View style={styles.cardTop}>
                      <View style={styles.cardTitleWrap}>
                        {h.photoUri ? (
                          <Image source={{ uri: h.photoUri }} style={styles.avatar} />
                        ) : (
                          <View
                            style={[
                              styles.iconBox,
                              { backgroundColor: palette.primarySoft },
                            ]}
                          >
                            <Bird size={18} color={palette.primary} />
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.cardTitle, { color: palette.text }]}>
                            {h.name ? `${h.name} (${h.ringCode})` : h.ringCode}
                          </Text>
                          <Text style={[styles.metaText, { color: palette.textMuted }]}>
                            {h.breed}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.rightBadges}>
                        {demo ? <Badge label={t.common.demoBadge} tone="warning" /> : null}
                        <Badge
                          label={t.flock.henStatuses[h.status]}
                          tone={statusTone(h.status)}
                        />
                        <ChevronRight size={18} color={palette.textMuted} />
                      </View>
                    </View>
                  </Card>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.flock.noHens}
            </Text>
          </Card>
        )
      ) : null}

      <CoopFormModal
        visible={coopModalOpen}
        defaultMode={settings.defaultManagementMode}
        errorMessage={formError}
        onSubmit={handleCreateCoop}
        onClose={() => setCoopModalOpen(false)}
      />

      <HenFormModal
        visible={henModalOpen}
        coops={realCoops}
        groups={groups.filter((g) => !isDemoId(g.id))}
        errorMessage={formError}
        onSubmit={handleCreateHen}
        onClose={() => setHenModalOpen(false)}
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
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 2,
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
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  cardTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    flex: 1,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  metaText: {
    fontSize: 12,
  },
  rightBadges: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  capacityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: SPACING.md,
    marginBottom: SPACING.xs,
  },
  capacityText: {
    fontSize: 12,
    fontWeight: "600",
  },
  barTrack: {
    height: 6,
    borderRadius: RADIUS.full,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: RADIUS.full,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
  },
});
