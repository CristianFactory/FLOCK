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
import type { FeedCategory, FeedSupply, FeedUnit } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export interface SupplyFormValues {
  name: string;
  category: FeedCategory;
  quantity: number;
  unit: FeedUnit;
  lowStockThreshold: number;
  initialPurchaseCostCents: number;
  supplier: string;
  notes: string;
}

interface SupplyFormModalProps {
  visible: boolean;
  initialSupply?: FeedSupply | null;
  errorMessage?: string | null;
  onSubmit: (values: SupplyFormValues) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: FeedCategory[] = [
  "layer_feed",
  "starter",
  "scratch",
  "grit",
  "supplement",
  "mix",
  "bedding",
  "other",
];
const UNITS: FeedUnit[] = ["kg", "g", "l", "bag", "unit"];

export function SupplyFormModal({
  visible,
  initialSupply,
  errorMessage,
  onSubmit,
  onClose,
}: SupplyFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [name, setName] = useState("");
  const [category, setCategory] = useState<FeedCategory>("layer_feed");
  const [quantity, setQuantity] = useState("25");
  const [unit, setUnit] = useState<FeedUnit>("kg");
  const [threshold, setThreshold] = useState("5");
  const [costEuros, setCostEuros] = useState("");
  const [supplier, setSupplier] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(initialSupply?.name ?? "");
      setCategory(initialSupply?.category ?? "layer_feed");
      setQuantity(initialSupply ? String(initialSupply.quantity) : "25");
      setUnit(initialSupply?.unit ?? "kg");
      setThreshold(String(initialSupply?.lowStockThreshold ?? 5));
      setCostEuros("");
      setSupplier("");
      setNotes(initialSupply?.notes ?? "");
    }
  }, [visible, initialSupply]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const parsedQty = Number.parseFloat(quantity.replace(",", "."));
      const parsedThresh = Number.parseFloat(threshold.replace(",", "."));
      const parsedCost = Number.parseFloat(costEuros.replace(",", "."));
      await onSubmit({
        name,
        category,
        quantity: Number.isFinite(parsedQty) ? parsedQty : -1,
        unit,
        lowStockThreshold: Number.isFinite(parsedThresh) ? parsedThresh : 0,
        initialPurchaseCostCents:
          Number.isFinite(parsedCost) && parsedCost > 0
            ? Math.round(parsedCost * 100)
            : 0,
        supplier,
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
                {initialSupply ? t.feed.editSupply : t.feed.newSupply}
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
                  {t.feed.form.nameLabel}
                </Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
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
                  {t.feed.form.categoryLabel}
                </Text>
                <View style={styles.chips}>
                  {CATEGORIES.map((cat) => {
                    const selected = cat === category;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => setCategory(cat)}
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
                          {t.feed.categories[cat]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.row}>
                {!initialSupply ? (
                  <View style={[styles.field, styles.half]}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {t.feed.form.quantityLabel}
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
                ) : null}
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.feed.form.thresholdLabel}
                  </Text>
                  <TextInput
                    value={threshold}
                    onChangeText={setThreshold}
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
                  {t.feed.form.unitLabel}
                </Text>
                <View style={styles.chips}>
                  {UNITS.map((u) => {
                    const selected = u === unit;
                    return (
                      <Pressable
                        key={u}
                        onPress={() => setUnit(u)}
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
                          {t.feed.units[u]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {!initialSupply ? (
                <View style={styles.row}>
                  <View style={[styles.field, styles.half]}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      {t.feed.form.initialCostLabel}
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
