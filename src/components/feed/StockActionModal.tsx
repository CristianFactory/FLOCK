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
import type {
  Coop,
  FeedSupply,
  FlockGroup,
  HealthTargetType,
  Hen,
} from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export type StockActionMode = "purchase" | "consumption" | "adjustment";

export interface StockActionValues {
  mode: StockActionMode;
  quantity: number;
  totalCostCents: number;
  supplier: string;
  date: string;
  targetType: HealthTargetType;
  targetId: string | null;
  notes: string;
}

interface StockActionModalProps {
  visible: boolean;
  mode: StockActionMode;
  supply: FeedSupply | null;
  coops: Coop[];
  groups: FlockGroup[];
  hens: Hen[];
  errorMessage?: string | null;
  onSubmit: (values: StockActionValues) => Promise<void>;
  onClose: () => void;
}

const TARGET_TYPES: HealthTargetType[] = ["coop", "group", "hen"];

export function StockActionModal({
  visible,
  mode,
  supply,
  coops,
  groups,
  hens,
  errorMessage,
  onSubmit,
  onClose,
}: StockActionModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [quantity, setQuantity] = useState("");
  const [costEuros, setCostEuros] = useState("");
  const [supplier, setSupplier] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [targetType, setTargetType] = useState<HealthTargetType>("coop");
  const [targetId, setTargetId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && supply) {
      setQuantity(mode === "adjustment" ? String(supply.quantity) : "");
      setCostEuros("");
      setSupplier("");
      setDate(new Date().toISOString().slice(0, 10));
      setTargetType("coop");
      setTargetId(coops[0]?.id ?? null);
      setNotes("");
    }
  }, [visible, mode, supply, coops]);

  const targetOptions =
    targetType === "coop"
      ? coops.map((c) => ({ id: c.id, label: c.name }))
      : targetType === "group"
        ? groups.map((g) => ({ id: g.id, label: g.name }))
        : hens.map((h) => ({
            id: h.id,
            label: h.name ? `${h.name} (${h.ringCode})` : h.ringCode,
          }));

  const title =
    mode === "purchase"
      ? t.feed.recordPurchase
      : mode === "consumption"
        ? t.feed.recordConsumption
        : t.feed.recordAdjustment;

  const qtyLabel =
    mode === "purchase"
      ? t.feed.form.purchaseQtyLabel
      : mode === "consumption"
        ? t.feed.form.consumedQtyLabel
        : t.feed.form.newQuantityLabel;

  const handleSave = async () => {
    setSaving(true);
    try {
      const parsedQty = Number.parseFloat(quantity.replace(",", "."));
      const parsedCost = Number.parseFloat(costEuros.replace(",", "."));
      await onSubmit({
        mode,
        quantity: Number.isFinite(parsedQty) ? parsedQty : -1,
        totalCostCents:
          Number.isFinite(parsedCost) && parsedCost >= 0
            ? Math.round(parsedCost * 100)
            : -1,
        supplier,
        date,
        targetType,
        targetId,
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
                {title} — {supply?.name ?? ""}
              </Text>
              {supply ? (
                <Text style={[styles.sub, { color: palette.textMuted }]}>
                  {supply.quantity} {t.feed.units[supply.unit]}
                </Text>
              ) : null}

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
                    {qtyLabel}
                  </Text>
                  <TextInput
                    value={quantity}
                    onChangeText={setQuantity}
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
                    {t.feed.form.dateLabel}
                  </Text>
                  <TextInput
                    value={date}
                    onChangeText={setDate}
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

              {mode === "purchase" ? (
                <View style={styles.row}>
                  <View style={[styles.field, styles.half]}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {t.feed.form.purchaseCostLabel}
                    </Text>
                    <TextInput
                      value={costEuros}
                      onChangeText={setCostEuros}
                      keyboardType="decimal-pad"
                      placeholder="14,50"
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
                      {t.feed.form.supplierLabel}
                    </Text>
                    <TextInput
                      value={supplier}
                      onChangeText={setSupplier}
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
              ) : null}

              {mode === "consumption" ? (
                <>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {t.feed.form.targetTypeLabel}
                    </Text>
                    <View style={styles.chips}>
                      {TARGET_TYPES.map((tt) => {
                        const selected = tt === targetType;
                        return (
                          <Pressable
                            key={tt}
                            onPress={() => {
                              setTargetType(tt);
                              if (tt === "coop") setTargetId(coops[0]?.id ?? null);
                              else if (tt === "group") setTargetId(groups[0]?.id ?? null);
                              else setTargetId(hens[0]?.id ?? null);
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
                  ) : null}
                </>
              ) : null}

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
    maxHeight: "88%",
    padding: SPACING.xl,
  },
  content: {
    gap: SPACING.md,
  },
  title: {
    fontSize: 19,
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
