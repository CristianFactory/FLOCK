import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import type {
  Coop,
  FlockGroup,
  HealthRecord,
  HealthRecordStatus,
  HealthRecordType,
  HealthSeverity,
  HealthTargetType,
  Hen,
} from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export interface HealthFormValues {
  targetType: HealthTargetType;
  targetId: string;
  type: HealthRecordType;
  title: string;
  symptoms: string;
  severity: HealthSeverity;
  medication: string;
  dosage: string;
  status: HealthRecordStatus;
  recordedAt: string;
  startDate: string;
  endDate: string;
  nextDueAt: string;
  notes: string;
  createReminder: boolean;
}

interface HealthRecordFormModalProps {
  visible: boolean;
  initialRecord?: HealthRecord | null;
  defaultType?: HealthRecordType;
  defaultTargetType?: HealthTargetType;
  defaultTargetId?: string;
  coops: Coop[];
  groups: FlockGroup[];
  hens: Hen[];
  errorMessage?: string | null;
  onSubmit: (values: HealthFormValues) => Promise<void>;
  onClose: () => void;
}

const RECORD_TYPES: HealthRecordType[] = [
  "illness",
  "injury",
  "treatment",
  "vaccination",
  "deworming",
  "prevention",
  "checkup",
];

const SEVERITIES: HealthSeverity[] = ["low", "medium", "high"];
const STATUSES: HealthRecordStatus[] = ["active", "monitoring", "resolved"];
const TARGET_TYPES: HealthTargetType[] = ["coop", "group", "hen"];

export function HealthRecordFormModal({
  visible,
  initialRecord,
  defaultType = "illness",
  defaultTargetType = "coop",
  defaultTargetId,
  coops,
  groups,
  hens,
  errorMessage,
  onSubmit,
  onClose,
}: HealthRecordFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [type, setType] = useState<HealthRecordType>(defaultType);
  const [targetType, setTargetType] = useState<HealthTargetType>(defaultTargetType);
  const [targetId, setTargetId] = useState("");
  const [title, setTitle] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [severity, setSeverity] = useState<HealthSeverity>("medium");
  const [status, setStatus] = useState<HealthRecordStatus>("active");
  const [medication, setMedication] = useState("");
  const [dosage, setDosage] = useState("");
  const [recordedAt, setRecordedAt] = useState(new Date().toISOString().slice(0, 10));
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [nextDueAt, setNextDueAt] = useState("");
  const [createReminder, setCreateReminder] = useState(true);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const pickFirstTarget = (tt: HealthTargetType): string => {
    if (tt === "coop") return coops[0]?.id ?? "";
    if (tt === "group") return groups[0]?.id ?? "";
    return hens[0]?.id ?? "";
  };

  useEffect(() => {
    if (visible) {
      const tt = initialRecord?.targetType ?? defaultTargetType;
      setType(initialRecord?.type ?? defaultType);
      setTargetType(tt);
      setTargetId(
        initialRecord?.targetId ?? defaultTargetId ?? pickFirstTarget(tt)
      );
      setTitle(initialRecord?.title ?? "");
      setSymptoms(initialRecord?.symptoms ?? "");
      setSeverity(initialRecord?.severity ?? "medium");
      setStatus(initialRecord?.status ?? "active");
      setMedication(initialRecord?.medication ?? "");
      setDosage(initialRecord?.dosage ?? "");
      setRecordedAt(
        initialRecord?.recordedAt ?? new Date().toISOString().slice(0, 10)
      );
      setStartDate(initialRecord?.startDate ?? "");
      setEndDate(initialRecord?.endDate ?? "");
      setNextDueAt(initialRecord?.nextDueAt ?? "");
      setCreateReminder(true);
      setNotes(initialRecord?.notes ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialRecord, defaultType, defaultTargetType, defaultTargetId]);

  const targetOptions: { id: string; label: string }[] =
    targetType === "coop"
      ? coops.map((c) => ({ id: c.id, label: c.name }))
      : targetType === "group"
        ? groups.map((g) => ({ id: g.id, label: g.name }))
        : hens.map((h) => ({
            id: h.id,
            label: h.name ? `${h.name} (${h.ringCode})` : h.ringCode,
          }));

  const isTreatment = type === "treatment";
  const isPrevention =
    type === "vaccination" || type === "deworming" || type === "prevention";

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit({
        targetType,
        targetId,
        type,
        title,
        symptoms,
        severity,
        medication,
        dosage,
        status,
        recordedAt,
        startDate,
        endDate,
        nextDueAt,
        notes,
        createReminder: Boolean(nextDueAt.trim()) && createReminder,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.content}>
              <Text style={[styles.title, { color: palette.text }]}>
                {initialRecord ? t.health.editRecord : t.health.newRecord}
              </Text>

              {errorMessage ? (
                <View style={[styles.errorBox, { backgroundColor: palette.dangerSoft }]}>
                  <Text style={[styles.errorText, { color: palette.danger }]}>
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.health.form.typeLabel}
                </Text>
                <View style={styles.chips}>
                  {RECORD_TYPES.map((rt) => {
                    const selected = rt === type;
                    return (
                      <Pressable
                        key={rt}
                        onPress={() => setType(rt)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: selected
                              ? palette.primary
                              : palette.surfaceMuted,
                            borderColor: selected ? palette.primary : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: selected ? palette.onPrimary : palette.text },
                          ]}
                        >
                          {t.health.types[rt]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {!defaultTargetId ? (
                <>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {t.health.form.targetTypeLabel}
                    </Text>
                    <View style={styles.chips}>
                      {TARGET_TYPES.map((tt) => {
                        const selected = tt === targetType;
                        return (
                          <Pressable
                            key={tt}
                            onPress={() => {
                              setTargetType(tt);
                              setTargetId(pickFirstTarget(tt));
                            }}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: selected
                                  ? palette.primary
                                  : palette.surfaceMuted,
                                borderColor: selected ? palette.primary : palette.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                { color: selected ? palette.onPrimary : palette.text },
                              ]}
                            >
                              {t.health.targets[tt]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {targetOptions.length > 0 ? (
                    <View style={styles.field}>
                      <Text style={[styles.label, { color: palette.textSecondary }]}>
                        {t.health.form.targetLabel}
                      </Text>
                      <View style={styles.chips}>
                        {targetOptions.map((opt) => {
                          const selected = opt.id === targetId;
                          return (
                            <Pressable
                              key={opt.id}
                              onPress={() => setTargetId(opt.id)}
                              style={[
                                styles.chip,
                                {
                                  backgroundColor: selected
                                    ? palette.primary
                                    : palette.surfaceMuted,
                                  borderColor: selected ? palette.primary : palette.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  { color: selected ? palette.onPrimary : palette.text },
                                ]}
                              >
                                {opt.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}
                </>
              ) : null}

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.health.form.titleLabel}
                </Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                      color: palette.text,
                    },
                  ]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.health.form.symptomsLabel}
                </Text>
                <TextInput
                  value={symptoms}
                  onChangeText={setSymptoms}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                      color: palette.text,
                    },
                  ]}
                />
              </View>

              <View style={styles.row}>
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.health.form.severityLabel}
                  </Text>
                  <View style={styles.chips}>
                    {SEVERITIES.map((sv) => {
                      const selected = sv === severity;
                      return (
                        <Pressable
                          key={sv}
                          onPress={() => setSeverity(sv)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: selected
                                ? palette.primary
                                : palette.surfaceMuted,
                              borderColor: selected ? palette.primary : palette.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: selected ? palette.onPrimary : palette.text },
                            ]}
                          >
                            {t.health.severities[sv]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.health.form.statusLabel}
                  </Text>
                  <View style={styles.chips}>
                    {STATUSES.map((st) => {
                      const selected = st === status;
                      return (
                        <Pressable
                          key={st}
                          onPress={() => setStatus(st)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: selected
                                ? palette.primary
                                : palette.surfaceMuted,
                              borderColor: selected ? palette.primary : palette.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              { color: selected ? palette.onPrimary : palette.text },
                            ]}
                          >
                            {t.health.statuses[st]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.health.form.recordedAtLabel}
                </Text>
                <TextInput
                  value={recordedAt}
                  onChangeText={setRecordedAt}
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                      color: palette.text,
                    },
                  ]}
                />
              </View>

              {isTreatment ? (
                <>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {t.health.form.medicationLabel}
                    </Text>
                    <TextInput
                      value={medication}
                      onChangeText={setMedication}
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surfaceMuted,
                          borderColor: palette.border,
                          color: palette.text,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {t.health.form.dosageLabel}
                    </Text>
                    <TextInput
                      value={dosage}
                      onChangeText={setDosage}
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surfaceMuted,
                          borderColor: palette.border,
                          color: palette.text,
                        },
                      ]}
                    />
                    <Text style={[styles.hint, { color: palette.textMuted }]}>
                      {t.health.form.dosageHint}
                    </Text>
                  </View>
                  <View style={styles.row}>
                    <View style={[styles.field, styles.half]}>
                      <Text style={[styles.label, { color: palette.textSecondary }]}>
                        {t.health.form.startDateLabel}
                      </Text>
                      <TextInput
                        value={startDate}
                        onChangeText={setStartDate}
                        placeholder="2026-12-10"
                        placeholderTextColor={palette.textMuted}
                        style={[
                          styles.input,
                          {
                            backgroundColor: palette.surfaceMuted,
                            borderColor: palette.border,
                            color: palette.text,
                          },
                        ]}
                      />
                    </View>
                    <View style={[styles.field, styles.half]}>
                      <Text style={[styles.label, { color: palette.textSecondary }]}>
                        {t.health.form.endDateLabel}
                      </Text>
                      <TextInput
                        value={endDate}
                        onChangeText={setEndDate}
                        placeholder="2026-12-15"
                        placeholderTextColor={palette.textMuted}
                        style={[
                          styles.input,
                          {
                            backgroundColor: palette.surfaceMuted,
                            borderColor: palette.border,
                            color: palette.text,
                          },
                        ]}
                      />
                    </View>
                  </View>
                </>
              ) : null}

              {isPrevention ? (
                <>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {t.health.form.nextDueAtLabel}
                    </Text>
                    <TextInput
                      value={nextDueAt}
                      onChangeText={setNextDueAt}
                      placeholder="2027-03-10"
                      placeholderTextColor={palette.textMuted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surfaceMuted,
                          borderColor: palette.border,
                          color: palette.text,
                        },
                      ]}
                    />
                  </View>
                  {!initialRecord ? (
                    <View style={styles.switchRow}>
                      <Text style={[styles.label, { color: palette.text, flex: 1 }]}>
                        {t.health.form.createReminderLabel}
                      </Text>
                      <Switch
                        value={createReminder}
                        onValueChange={setCreateReminder}
                        trackColor={{ true: palette.primary }}
                      />
                    </View>
                  ) : null}
                </>
              ) : null}

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.health.form.notesLabel}
                </Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  numberOfLines={2}
                  style={[
                    styles.input,
                    styles.multiline,
                    {
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                      color: palette.text,
                    },
                  ]}
                />
              </View>

              <View style={styles.actions}>
                <Pressable
                  onPress={onClose}
                  style={[
                    styles.button,
                    { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.buttonText, { color: palette.text }]}>
                    {t.flock.actions.cancel}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSave}
                  disabled={saving}
                  style={[
                    styles.button,
                    { backgroundColor: palette.primary, borderColor: palette.primary },
                  ]}
                >
                  <Text style={[styles.buttonText, { color: palette.onPrimary }]}>
                    {t.flock.actions.save}
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.48)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderWidth: 1,
    maxHeight: "90%",
    padding: SPACING.xl,
  },
  content: {
    gap: SPACING.md,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
  },
  errorBox: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  errorText: {
    fontSize: 13,
    fontWeight: "600",
  },
  field: {
    gap: 6,
  },
  row: {
    flexDirection: "row",
    gap: SPACING.md,
  },
  half: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  hint: {
    fontSize: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    fontSize: 15,
  },
  multiline: {
    minHeight: 64,
    textAlignVertical: "top",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs + 2,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  button: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.sm + 3,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
