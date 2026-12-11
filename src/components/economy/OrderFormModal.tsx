import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { calculateEggTotalCents } from "../../core/database/economyRepository";
import type { Buyer, EggPricingConfig } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export interface OrderFormValues {
  buyerId: string | null;
  buyerNameNote: string;
  eggQuantity: number;
  agreedTotalCents: number;
  orderDate: string;
  dueDate: string;
  notes: string;
}

interface OrderFormModalProps {
  visible: boolean;
  availableEggs: number;
  pricing: EggPricingConfig;
  buyers: Buyer[];
  errorMessage?: string | null;
  onSubmit: (values: OrderFormValues) => Promise<void>;
  onClose: () => void;
}

export function OrderFormModal({
  visible,
  availableEggs,
  pricing,
  buyers,
  errorMessage,
  onSubmit,
  onClose,
}: OrderFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [buyerId, setBuyerId] = useState<string | null>(null);
  const [buyerNameNote, setBuyerNameNote] = useState("");
  const [qty, setQty] = useState("12");
  const [totalInput, setTotalInput] = useState("");
  const [orderDate, setOrderDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setBuyerId(buyers[0]?.id ?? null);
      setBuyerNameNote("");
      setQty("12");
      const tCents = calculateEggTotalCents(12, pricing.packSize, pricing.packPriceCents);
      setTotalInput((tCents / 100).toFixed(2).replace(".", ","));
      const today = new Date().toISOString().slice(0, 10);
      setOrderDate(today);
      setDueDate(today);
      setNotes("");
    }
  }, [visible, buyers, pricing]);

  const handleQtyChange = (val: string) => {
    setQty(val);
    const q = Number.parseInt(val, 10) || 0;
    const tCents = calculateEggTotalCents(q, pricing.packSize, pricing.packPriceCents);
    setTotalInput((tCents / 100).toFixed(2).replace(".", ","));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const q = Number.parseInt(qty, 10) || 0;
      const agreedTotalCents = Math.max(
        0,
        Math.round((Number.parseFloat(totalInput.replace(",", ".")) || 0) * 100)
      );
      await onSubmit({
        buyerId,
        buyerNameNote,
        eggQuantity: q,
        agreedTotalCents,
        orderDate,
        dueDate,
        notes,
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
                {t.economy.orders.newOrder}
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
                  {t.economy.form.buyerLabel}
                </Text>
                <View style={styles.chips}>
                  <Pressable
                    onPress={() => setBuyerId(null)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          buyerId === null ? palette.primary : palette.surfaceMuted,
                        borderColor: buyerId === null ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: buyerId === null ? palette.onPrimary : palette.text },
                      ]}
                    >
                      {t.economy.sales.occasionalBuyer}
                    </Text>
                  </Pressable>
                  {buyers.map((b) => {
                    const selected = b.id === buyerId;
                    return (
                      <Pressable
                        key={b.id}
                        onPress={() => setBuyerId(b.id)}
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
                          {b.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {buyerId === null ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.economy.form.occasionalNameLabel}
                  </Text>
                  <TextInput
                    value={buyerNameNote}
                    onChangeText={setBuyerNameNote}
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
              ) : null}

              <View style={styles.row}>
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.economy.form.eggQuantityLabel}
                  </Text>
                  <TextInput
                    value={qty}
                    onChangeText={handleQtyChange}
                    keyboardType="number-pad"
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
                    {t.economy.form.totalLabel}
                  </Text>
                  <TextInput
                    value={totalInput}
                    onChangeText={setTotalInput}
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
              </View>

              <View style={styles.row}>
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.economy.form.dateLabel}
                  </Text>
                  <TextInput
                    value={orderDate}
                    onChangeText={setOrderDate}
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
                    {t.economy.form.dueDateLabel}
                  </Text>
                  <TextInput
                    value={dueDate}
                    onChangeText={setDueDate}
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
