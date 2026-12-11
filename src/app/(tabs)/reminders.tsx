import { useFocusEffect, useRouter } from "expo-router";
import {
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  XCircle,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import {
  ReminderFormModal,
  type ReminderFormValues,
} from "../../components/reminders/ReminderFormModal";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { economyRepository } from "../../core/database/economyRepository";
import { feedRepository } from "../../core/database/feedRepository";
import { healthRepository } from "../../core/database/healthRepository";
import { reminderRepository } from "../../core/database/reminderRepository";
import {
  DEFAULT_NOTIFICATION_PREFS,
  type AutomaticAlertItem,
  type NotificationCategoryPrefs,
  type Reminder,
} from "../../core/models";
import {
  computeAutomaticAlerts,
  requestLocalNotificationPermissions,
} from "../../core/notifications/notificationService";
import { formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

type ReminderSegment = "pending" | "overdue" | "completed" | "history";

export default function RemindersScreen() {
  const router = useRouter();
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();

  const [segment, setSegment] = useState<ReminderSegment>("pending");
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [autoAlerts, setAutoAlerts] = useState<AutomaticAlertItem[]>([]);
  const [prefs, setPrefs] = useState<NotificationCategoryPrefs>(
    DEFAULT_NOTIFICATION_PREFS
  );
  const [permMessage, setPermMessage] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [
      remList,
      loadedPrefs,
      healthRecords,
      kitItems,
      feedSupplies,
      orders,
      sales,
    ] = await Promise.all([
      reminderRepository.listReminders(),
      reminderRepository.getNotificationPrefs(),
      healthRepository.listRecords(),
      healthRepository.listMedicineItems(),
      feedRepository.listSupplies(),
      economyRepository.listOrders(),
      economyRepository.listSales(),
    ]);

    setReminders(remList);
    setPrefs(loadedPrefs);
    setAutoAlerts(
      computeAutomaticAlerts({
        healthRecords,
        kitItems,
        feedSupplies,
        orders,
        sales,
        prefs: loadedPrefs,
      })
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const today = new Date().toISOString().slice(0, 10);

  const pendingReminders = useMemo(
    () =>
      reminders.filter(
        (r) => !r.isCompleted && !r.isCancelled && r.dueAt >= today
      ),
    [reminders, today]
  );

  const overdueReminders = useMemo(
    () =>
      reminders.filter(
        (r) => !r.isCompleted && !r.isCancelled && r.dueAt < today
      ),
    [reminders, today]
  );

  const completedReminders = useMemo(
    () => reminders.filter((r) => r.isCompleted),
    [reminders]
  );

  const pendingAuto = useMemo(
    () => autoAlerts.filter((a) => !a.isOverdue),
    [autoAlerts]
  );
  const overdueAuto = useMemo(
    () => autoAlerts.filter((a) => a.isOverdue),
    [autoAlerts]
  );

  const handleRequestPerms = async () => {
    const status = await requestLocalNotificationPermissions();
    setPermMessage(
      status === "granted"
        ? t.reminders.permissionGranted
        : t.reminders.permissionDenied
    );
  };

  const handleCreate = async (values: ReminderFormValues) => {
    setFormError(null);
    try {
      await reminderRepository.createReminder(values);
      setModalOpen(false);
      await loadData();
    } catch {
      setFormError(t.flock.errors.generic);
    }
  };

  const handleTogglePref = async (key: keyof NotificationCategoryPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    await reminderRepository.saveNotificationPrefs(next);
    await loadData();
  };

  const displayedCustom =
    segment === "pending"
      ? pendingReminders
      : segment === "overdue"
        ? overdueReminders
        : segment === "completed"
          ? completedReminders
          : reminders;

  const displayedAuto =
    segment === "pending"
      ? pendingAuto
      : segment === "overdue"
        ? overdueAuto
        : [];

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: palette.text }]}>
            {t.reminders.title}
          </Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {t.reminders.subtitle}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: palette.primary },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Plus size={18} color={palette.onPrimary} />
          <Text style={[styles.addButtonText, { color: palette.onPrimary }]}>
            {t.reminders.newReminder}
          </Text>
        </Pressable>
      </View>

      {/* Android Permission & Limitation */}
      <Card variant="muted">
        <View style={styles.permBox}>
          <Pressable
            onPress={handleRequestPerms}
            style={[styles.permBtn, { backgroundColor: palette.primarySoft }]}
          >
            <BellRing size={15} color={palette.primary} />
            <Text style={[styles.permBtnText, { color: palette.primary }]}>
              {t.reminders.permissionButton}
            </Text>
          </Pressable>
          {permMessage ? (
            <Text style={[styles.permMsg, { color: palette.text }]}>{permMessage}</Text>
          ) : null}
          <Text style={[styles.noteText, { color: palette.textMuted }]}>
            {t.reminders.androidLimitationNote}
          </Text>
        </View>
      </Card>

      {/* Segments */}
      <SegmentedControl<ReminderSegment>
        value={segment}
        onChange={setSegment}
        options={[
          { value: "pending", label: t.reminders.segments.pending },
          { value: "overdue", label: t.reminders.segments.overdue },
          { value: "completed", label: t.reminders.segments.completed },
          { value: "history", label: t.reminders.segments.history },
        ]}
      />

      {/* Automatic Alerts */}
      {displayedAuto.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t.reminders.automaticTitle} />
          <View style={styles.list}>
            {displayedAuto.map((a) => (
              <Card key={a.id}>
                <View style={styles.cardTop}>
                  <View style={styles.leftRow}>
                    <Bell
                      size={16}
                      color={a.isOverdue ? palette.danger : palette.warning}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: palette.text }]}>
                        {a.title}
                      </Text>
                      <Text style={[styles.metaText, { color: palette.textMuted }]}>
                        {t.reminders.categoryLabels[a.category]} ·{" "}
                        {formatDateShort(a.dueAt, locale)}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => router.push(a.route)}
                    style={[styles.linkPill, { backgroundColor: palette.primarySoft }]}
                  >
                    <ExternalLink size={12} color={palette.primary} />
                    <Text style={[styles.linkPillText, { color: palette.primary }]}>
                      {t.reminders.actions.openRelated}
                    </Text>
                  </Pressable>
                </View>
              </Card>
            ))}
          </View>
        </View>
      ) : null}

      {/* Custom Reminders */}
      <View style={styles.section}>
        <SectionHeader title={t.reminders.customTitle} />
        {displayedCustom.length > 0 ? (
          <View style={styles.list}>
            {displayedCustom.map((r) => (
              <Card key={r.id} variant={r.isCancelled ? "muted" : "default"}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: palette.text }]}>
                      {r.title}
                    </Text>
                    <Text style={[styles.metaText, { color: palette.textMuted }]}>
                      {formatDateShort(r.dueAt, locale)}
                      {r.dueTime ? ` ${r.dueTime}` : ""} ·{" "}
                      {t.reminders.frequencies[r.frequency]}
                    </Text>
                  </View>
                  {r.isCancelled ? (
                    <Badge label={t.reminders.cancelledBadge} tone="danger" />
                  ) : r.isCompleted ? (
                    <Badge label={t.reminders.segments.completed} tone="accent" />
                  ) : null}
                </View>

                {!r.isCompleted && !r.isCancelled ? (
                  <View style={styles.actionsWrap}>
                    <Pressable
                      onPress={async () => {
                        await reminderRepository.completeReminder(r.id);
                        await loadData();
                      }}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.accentSoft,
                          borderColor: palette.accent,
                        },
                      ]}
                    >
                      <CheckCircle2 size={13} color={palette.success} />
                      <Text style={[styles.pillText, { color: palette.success }]}>
                        {t.reminders.actions.complete}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={async () => {
                        await reminderRepository.snoozeReminder(r.id, 1);
                        await loadData();
                      }}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.surfaceMuted,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Clock size={13} color={palette.text} />
                      <Text style={[styles.pillText, { color: palette.text }]}>
                        {t.reminders.actions.snooze1d}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={async () => {
                        await reminderRepository.cancelReminder(r.id);
                        await loadData();
                      }}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.dangerSoft,
                          borderColor: palette.danger,
                        },
                      ]}
                    >
                      <XCircle size={13} color={palette.danger} />
                      <Text style={[styles.pillText, { color: palette.danger }]}>
                        {t.reminders.actions.cancel}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </Card>
            ))}
          </View>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {segment === "pending"
                ? t.reminders.emptyPending
                : segment === "overdue"
                  ? t.reminders.emptyOverdue
                  : segment === "completed"
                    ? t.reminders.emptyCompleted
                    : t.reminders.emptyHistory}
            </Text>
          </Card>
        )}
      </View>

      {/* Category Toggles */}
      <View style={styles.section}>
        <SectionHeader title={t.reminders.categoriesTitle} />
        <Card>
          {(
            [
              "health",
              "feeding",
              "cleaning",
              "inventory",
              "orders",
              "payments",
              "general",
            ] as (keyof NotificationCategoryPrefs)[]
          ).map((key, idx) => (
            <View
              key={key}
              style={[
                styles.prefRow,
                idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
              ]}
            >
              <Text style={[styles.prefLabel, { color: palette.text }]}>
                {t.reminders.categoryLabels[key]}
              </Text>
              <Switch
                value={prefs[key]}
                onValueChange={() => handleTogglePref(key)}
                trackColor={{ true: palette.primary }}
              />
            </View>
          ))}
        </Card>
      </View>

      <ReminderFormModal
        visible={modalOpen}
        errorMessage={formError}
        onSubmit={handleCreate}
        onClose={() => setModalOpen(false)}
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
  permBox: {
    gap: SPACING.xs + 2,
  },
  permBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 3,
    borderRadius: RADIUS.full,
  },
  permBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  permMsg: {
    fontSize: 12,
    fontWeight: "600",
  },
  noteText: {
    fontSize: 12,
    lineHeight: 17,
  },
  section: {
    gap: SPACING.sm,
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
  leftRow: {
    flexDirection: "row",
    alignItems: "center",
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
  linkPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs + 1,
    borderRadius: RADIUS.full,
  },
  linkPillText: {
    fontSize: 11,
    fontWeight: "700",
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
  emptyText: {
    fontSize: 13,
    textAlign: "center",
  },
  prefRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: SPACING.xs + 2,
  },
  prefLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
});
