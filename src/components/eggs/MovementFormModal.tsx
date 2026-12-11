import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { EggMovementType } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export type OutboundMovementType = Exclude<EggMovementType, "collection">;

interface MovementFormModalProps {
  visible: boolean;
  availableEggs: number;
  errorMessage?: string | null;
  onSubmit: (
    movementType: OutboundMovementType,
    quantity: number,
    occurredAt: string,
    notes: string
  ) => Promise<void>;
  onClose: () => void;
}

const MOVEMENT_TYPES: OutboundMovementType[] = [
  "consumption",
  "reservation",
  "sale",
  "breakage",
];

export function MovementFormModal({
  visible,
  availableEggs,
  errorMessage,
  onSubmit,
  onClose,
}: MovementFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [movementType, setMovementType] = useState<OutboundMovementType>("consumption");
  const [quantity, setQuantity] = useState("");
  const [occurredAt, setOccurredAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setMovementType("consumption");
      setQuantity("");
      setOccurredAt(new Date().toISOString().slice(0, 10));
      setNotes("");
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit(
        movementType,
        Number.parseInt(quantity, 10) || 0,
        occurredAt,
        notes
      );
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
            {t.eggs.stock.registerMovement}
          </Text>
          <Text style={[styles.sub, { color: palette.textMuted }]}>
            {t.eggs.stock.available}: {availableEggs} {t.common.eggsUnit}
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
              {t.eggs.stock.movementTypeLabel}
            </Text>
            <View style={styles.chips}>
              {MOVEMENT_TYPES.map((mt) => {
                const selected = mt === movementType;
                return (
                  <Pressable
                    key={mt}
                    onPress={() => setMovementType(mt)}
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
                      {t.eggs.stock.types[mt]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.field, styles.half]}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                {t.eggs.form.quantityLabel}
              </Text>
              <TextInput
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="number-pad"
                placeholder="6"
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
                {t.eggs.form.dateLabel}
              </Text>
              <TextInput
                value={occurredAt}
                onChangeText={setOccurredAt}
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

          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.eggs.form.notesLabel}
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
  sub: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: -SPACING.xs,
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
