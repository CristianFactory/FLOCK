import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { PaymentMethod, Sale } from "../../core/models";
import { formatCents } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface PaymentModalProps {
  visible: boolean;
  sale: Sale | null;
  errorMessage?: string | null;
  onSubmit: (
    amountCents: number,
    paidAt: string,
    method: PaymentMethod,
    notes: string
  ) => Promise<void>;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ["cash", "transfer", "bizum", "other"];

export function PaymentModal({
  visible,
  sale,
  errorMessage,
  onSubmit,
  onClose,
}: PaymentModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();

  const [amountInput, setAmountInput] = useState("");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const remaining = sale ? Math.max(0, sale.totalCents - sale.paidCents) : 0;

  useEffect(() => {
    if (visible && sale) {
      setAmountInput((remaining / 100).toFixed(2).replace(".", ","));
      setPaidAt(new Date().toISOString().slice(0, 10));
      setMethod("cash");
      setNotes("");
    }
  }, [visible, sale, remaining]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const amountCents = Math.round(
        (Number.parseFloat(amountInput.replace(",", ".")) || 0) * 100
      );
      await onSubmit(amountCents, paidAt, method, notes);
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
            {t.economy.sales.recordPayment}
          </Text>
          <Text style={[styles.sub, { color: palette.textMuted }]}>
            {t.economy.sales.pendingLabel}: {formatCents(remaining, locale)}
          </Text>

          {errorMessage ? (
            <View style={[styles.errorBox, { backgroundColor: palette.dangerSoft }]}>
              <Text style={[styles.errorText, { color: palette.danger }]}>
                {errorMessage}
              </Text>
            </View>
          ) : null}

          <View style={styles.row}>
            <View style={[styles.field, styles.half]}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                {t.economy.form.paymentAmountLabel}
              </Text>
              <TextInput
                value={amountInput}
                onChangeText={setAmountInput}
                keyboardType="decimal-pad"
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
                {t.economy.form.dateLabel}
              </Text>
              <TextInput
                value={paidAt}
                onChangeText={setPaidAt}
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
              {t.economy.form.paymentMethodLabel}
            </Text>
            <View style={styles.chips}>
              {METHODS.map((m) => {
                const selected = m === method;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMethod(m)}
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
                      {t.economy.paymentMethods[m]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.economy.form.notesLabel}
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
