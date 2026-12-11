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
import type { Buyer, EggPricingConfig, PaymentMethod } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export interface SaleFormValues {
  buyerId: string | null;
  eggQuantity: number;
  unitPackSize: number;
  unitPackPriceCents: number;
  totalCents: number;
  initialPaidCents: number;
  paymentMethod: PaymentMethod;
  soldAt: string;
  notes: string;
}

interface SaleFormModalProps {
  visible: boolean;
  availableEggs: number;
  pricing: EggPricingConfig;
  buyers: Buyer[];
  errorMessage?: string | null;
  onSubmit: (values: SaleFormValues) => Promise<void>;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ["cash", "transfer", "bizum", "other"];

export function SaleFormModal({
  visible,
  availableEggs,
  pricing,
  buyers,
  errorMessage,
  onSubmit,
  onClose,
}: SaleFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [buyerId, setBuyerId] = useState<string | null>(null);
  const [qty, setQty] = useState("12");
  const [packSize, setPackSize] = useState(String(pricing.packSize));
  const [packPrice, setPackPrice] = useState(
    (pricing.packPriceCents / 100).toFixed(2).replace(".", ",")
  );
  const [totalInput, setTotalInput] = useState("");
  const [paidInput, setPaidInput] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [soldAt, setSoldAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setBuyerId(null);
      setQty("12");
      setPackSize(String(pricing.packSize));
      setPackPrice((pricing.packPriceCents / 100).toFixed(2).replace(".", ","));
      const initialTotal = calculateEggTotalCents(12, pricing.packSize, pricing.packPriceCents);
      const formatted = (initialTotal / 100).toFixed(2).replace(".", ",");
      setTotalInput(formatted);
      setPaidInput(formatted);
      setMethod("cash");
      setSoldAt(new Date().toISOString().slice(0, 10));
      setNotes("");
    }
  }, [visible, pricing]);

  const recalcTotal = (nextQty: string, nextPackSize: string, nextPackPrice: string) => {
    const q = Number.parseInt(nextQty, 10) || 0;
    const ps = Math.max(1, Number.parseInt(nextPackSize, 10) || pricing.packSize);
    const pp = Math.max(
      0,
      Math.round((Number.parseFloat(nextPackPrice.replace(",", ".")) || 0) * 100)
    );
    const total = calculateEggTotalCents(q, ps, pp);
    const formatted = (total / 100).toFixed(2).replace(".", ",");
    setTotalInput(formatted);
    setPaidInput(formatted);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const q = Number.parseInt(qty, 10) || 0;
      const ps = Math.max(1, Number.parseInt(packSize, 10) || pricing.packSize);
      const pp = Math.max(
        0,
        Math.round((Number.parseFloat(packPrice.replace(",", ".")) || 0) * 100)
      );
      const totalCents = Math.max(
        0,
        Math.round((Number.parseFloat(totalInput.replace(",", ".")) || 0) * 100)
      );
      const initialPaidCents = Math.max(
        0,
        Math.round((Number.parseFloat(paidInput.replace(",", ".")) || 0) * 100)
      );
      await onSubmit({
        buyerId,
        eggQuantity: q,
        unitPackSize: ps,
        unitPackPriceCents: pp,
        totalCents,
        initialPaidCents,
        paymentMethod: method,
        soldAt,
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
                {t.economy.sales.newSale}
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

              <View style={styles.row}>
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.economy.form.eggQuantityLabel}
                  </Text>
                  <TextInput
                    value={qty}
                    onChangeText={(v) => {
                      setQty(v);
                      recalcTotal(v, packSize, packPrice);
                    }}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      {
                        backgroundColor: palette.surfaceMuted,
                        borderColor: palette.primary,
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
                    value={soldAt}
                    onChangeText={setSoldAt}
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
                    {t.economy.form.packSizeLabel}
                  </Text>
                  <TextInput
                    value={packSize}
                    onChangeText={(v) => {
                      setPackSize(v);
                      recalcTotal(qty, v, packPrice);
                    }}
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
                    {t.economy.form.packPriceLabel}
                  </Text>
                  <TextInput
                    value={packPrice}
                    onChangeText={(v) => {
                      setPackPrice(v);
                      recalcTotal(qty, packSize, v);
                    }}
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
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.economy.form.initialPaidLabel}
                  </Text>
                  <TextInput
                    value={paidInput}
                    onChangeText={setPaidInput}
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
