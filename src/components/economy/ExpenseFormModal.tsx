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
import type { Coop, ExpenseCategory } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export interface ExpenseFormValues {
  category: ExpenseCategory;
  customCategory: string;
  coopId: string | null;
  title: string;
  amountCents: number;
  incurredAt: string;
  supplier: string;
  notes: string;
}

interface ExpenseFormModalProps {
  visible: boolean;
  coops: Coop[];
  errorMessage?: string | null;
  onSubmit: (values: ExpenseFormValues) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: ExpenseCategory[] = [
  "feed",
  "health",
  "equipment",
  "maintenance",
  "birds",
  "transport",
  "other",
];

export function ExpenseFormModal({
  visible,
  coops,
  errorMessage,
  onSubmit,
  onClose,
}: ExpenseFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [category, setCategory] = useState<ExpenseCategory>("equipment");
  const [customCategory, setCustomCategory] = useState("");
  const [coopId, setCoopId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [incurredAt, setIncurredAt] = useState(new Date().toISOString().slice(0, 10));
  const [supplier, setSupplier] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setCategory("equipment");
      setCustomCategory("");
      setCoopId(null);
      setTitle("");
      setAmountInput("");
      setIncurredAt(new Date().toISOString().slice(0, 10));
      setSupplier("");
      setNotes("");
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const amountCents = Math.round(
        (Number.parseFloat(amountInput.replace(",", ".")) || 0) * 100
      );
      await onSubmit({
        category,
        customCategory,
        coopId,
        title,
        amountCents,
        incurredAt,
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
                {t.economy.expenses.newExpense}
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
                  {t.economy.form.expenseTitleLabel}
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

              <View style={styles.row}>
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.economy.form.totalLabel}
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
                    value={incurredAt}
                    onChangeText={setIncurredAt}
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
                  {t.economy.form.expenseCategoryLabel}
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
                          {t.economy.expenses.categories[cat]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {category === "other" ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.economy.form.customCategoryLabel}
                  </Text>
                  <TextInput
                    value={customCategory}
                    onChangeText={setCustomCategory}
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

              {coops.length > 0 ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.economy.form.expenseCoopLabel}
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
                        {t.economy.form.noCoop}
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
                  {t.economy.form.supplierLabel}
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
