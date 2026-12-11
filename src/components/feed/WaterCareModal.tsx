import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Coop, WaterCareType } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface WaterCareModalProps {
  visible: boolean;
  coops: Coop[];
  errorMessage?: string | null;
  onSubmit: (
    careType: WaterCareType,
    coopId: string | null,
    loggedAt: string,
    notes: string
  ) => Promise<void>;
  onClose: () => void;
}

const CARE_TYPES: WaterCareType[] = [
  "water_check",
  "drinker_clean",
  "feeder_clean",
  "bedding_change",
  "other",
];

export function WaterCareModal({
  visible,
  coops,
  errorMessage,
  onSubmit,
  onClose,
}: WaterCareModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [careType, setCareType] = useState<WaterCareType>("water_check");
  const [coopId, setCoopId] = useState<string | null>(null);
  const [loggedAt, setLoggedAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setCareType("water_check");
      setCoopId(coops[0]?.id ?? null);
      setLoggedAt(new Date().toISOString().slice(0, 10));
      setNotes("");
    }
  }, [visible, coops]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit(careType, coopId, loggedAt, notes);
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
            {t.feed.newWaterCare}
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
              {t.feed.form.careTypeLabel}
            </Text>
            <View style={styles.chips}>
              {CARE_TYPES.map((ct) => {
                const selected = ct === careType;
                return (
                  <Pressable
                    key={ct}
                    onPress={() => setCareType(ct)}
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
                      {t.feed.careTypes[ct]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {coops.length > 0 ? (
            <View style={styles.field}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                {t.feed.form.coopLabel}
              </Text>
              <View style={styles.chips}>
                <Pressable
                  onPress={() => setCoopId(null)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        coopId === null ? palette.primary : palette.surfaceMuted,
                      borderColor: coopId === null ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: coopId === null ? palette.onPrimary : palette.text },
                    ]}
                  >
                    {t.feed.form.noCoop}
                  </Text>
                </Pressable>
                {coops.map((c) => {
                  const selected = c.id === coopId;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setCoopId(c.id)}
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
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.feed.form.dateLabel}
            </Text>
            <TextInput
              value={loggedAt}
              onChangeText={setLoggedAt}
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
              {t.feed.form.notesLabel}
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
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
    maxWidth: 440,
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
