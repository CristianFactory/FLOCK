import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { ReminderFrequency } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface CareTaskModalProps {
  visible: boolean;
  errorMessage?: string | null;
  onSubmit: (
    title: string,
    category: "feeding" | "cleaning",
    dueAt: string,
    frequency: ReminderFrequency
  ) => Promise<void>;
  onClose: () => void;
}

const FREQUENCIES: ReminderFrequency[] = ["once", "daily", "weekly", "monthly"];

export function CareTaskModal({
  visible,
  errorMessage,
  onSubmit,
  onClose,
}: CareTaskModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<"feeding" | "cleaning">("feeding");
  const [dueAt, setDueAt] = useState(new Date().toISOString().slice(0, 10));
  const [frequency, setFrequency] = useState<ReminderFrequency>("daily");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setTitle("");
      setCategory("feeding");
      setDueAt(new Date().toISOString().slice(0, 10));
      setFrequency("daily");
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit(title, category, dueAt, frequency);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.dialog,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.title, { color: palette.text }]}>
            {t.feed.newCareTask}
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
              {t.feed.form.taskTitleLabel}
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
              {t.feed.form.frequencyLabel}
            </Text>
            <View style={styles.chips}>
              {FREQUENCIES.map((fr) => {
                const selected = fr === frequency;
                return (
                  <Pressable
                    key={fr}
                    onPress={() => setFrequency(fr)}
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
                      {t.reminders.frequencies[fr]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.feed.form.dateLabel}
            </Text>
            <TextInput
              value={dueAt}
              onChangeText={setDueAt}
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
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.48)",
    justifyContent: "center",
    alignItems: "center",
    padding: SPACING.lg,
  },
  dialog: {
    width: "100%",
    maxWidth: 420,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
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
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    fontSize: 15,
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
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  button: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
