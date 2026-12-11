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
import type { Coop, EggCollection, FlockGroup } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export interface CollectionFormValues {
  coopId: string | null;
  groupId: string | null;
  henId: string | null;
  collectedAt: string;
  collectedTime: string;
  quantity: number;
  brokenCount: number;
  dirtyCount: number;
  notes: string;
}

interface CollectionFormModalProps {
  visible: boolean;
  initialItem?: EggCollection | null;
  defaultDate?: string;
  defaultCoopId?: string | null;
  defaultHenId?: string | null;
  coops: Coop[];
  groups: FlockGroup[];
  errorMessage?: string | null;
  onSubmit: (values: CollectionFormValues) => Promise<void>;
  onClose: () => void;
}

export function CollectionFormModal({
  visible,
  initialItem,
  defaultDate,
  defaultCoopId,
  defaultHenId,
  coops,
  groups,
  errorMessage,
  onSubmit,
  onClose,
}: CollectionFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [coopId, setCoopId] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [collectedAt, setCollectedAt] = useState("");
  const [collectedTime, setCollectedTime] = useState("");
  const [quantity, setQuantity] = useState("");
  const [brokenCount, setBrokenCount] = useState("0");
  const [dirtyCount, setDirtyCount] = useState("0");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      const now = new Date();
      setCoopId(initialItem?.coopId ?? defaultCoopId ?? coops[0]?.id ?? null);
      setGroupId(initialItem?.groupId ?? null);
      setCollectedAt(
        initialItem?.collectedAt ?? defaultDate ?? now.toISOString().slice(0, 10)
      );
      setCollectedTime(initialItem?.collectedTime ?? now.toISOString().slice(11, 16));
      setQuantity(initialItem ? String(initialItem.quantity) : "");
      setBrokenCount(String(initialItem?.brokenCount ?? 0));
      setDirtyCount(String(initialItem?.dirtyCount ?? 0));
      setNotes(initialItem?.notes ?? "");
    }
  }, [visible, initialItem, defaultDate, defaultCoopId, coops]);

  const coopGroups = coopId ? groups.filter((g) => g.coopId === coopId) : [];

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit({
        coopId,
        groupId,
        henId: initialItem?.henId ?? defaultHenId ?? null,
        collectedAt,
        collectedTime,
        quantity: Number.parseInt(quantity, 10) || 0,
        brokenCount: Number.parseInt(brokenCount, 10) || 0,
        dirtyCount: Number.parseInt(dirtyCount, 10) || 0,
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
                {initialItem ? t.eggs.editCollection : t.eggs.quickRegister}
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
                  {t.eggs.form.quantityLabel}
                </Text>
                <TextInput
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="number-pad"
                  placeholder="12"
                  placeholderTextColor={palette.textMuted}
                  autoFocus={!initialItem}
                  style={[
                    styles.input,
                    styles.quantityInput,
                    {
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.primary,
                      color: palette.text,
                    },
                  ]}
                />
              </View>

              <View style={styles.row}>
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.eggs.form.dateLabel}
                  </Text>
                  <TextInput
                    value={collectedAt}
                    onChangeText={setCollectedAt}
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
                    {t.eggs.form.timeLabel}
                  </Text>
                  <TextInput
                    value={collectedTime}
                    onChangeText={setCollectedTime}
                    placeholder="09:30"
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

              <View style={styles.row}>
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.eggs.form.brokenLabel}
                  </Text>
                  <TextInput
                    value={brokenCount}
                    onChangeText={setBrokenCount}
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
                    {t.eggs.form.dirtyLabel}
                  </Text>
                  <TextInput
                    value={dirtyCount}
                    onChangeText={setDirtyCount}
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
              </View>

              {coops.length > 0 && !defaultHenId ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.eggs.form.coopLabel}
                  </Text>
                  <View style={styles.chips}>
                    {coops.map((c) => {
                      const selected = c.id === coopId;
                      return (
                        <Pressable
                          key={c.id}
                          onPress={() => {
                            setCoopId(c.id);
                            setGroupId(null);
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
                            {c.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {coopGroups.length > 0 && !defaultHenId ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.eggs.form.groupLabel}
                  </Text>
                  <View style={styles.chips}>
                    <Pressable
                      onPress={() => setGroupId(null)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor:
                            groupId === null ? palette.primary : palette.surfaceMuted,
                          borderColor:
                            groupId === null ? palette.primary : palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: groupId === null ? palette.onPrimary : palette.text },
                        ]}
                      >
                        {t.eggs.form.noGroup}
                      </Text>
                    </Pressable>
                    {coopGroups.map((g) => {
                      const selected = g.id === groupId;
                      return (
                        <Pressable
                          key={g.id}
                          onPress={() => setGroupId(g.id)}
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
                            {g.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.eggs.form.notesLabel}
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
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    fontSize: 15,
  },
  quantityInput: {
    fontSize: 22,
    fontWeight: "800",
    borderWidth: 2,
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
    fontSize: 13,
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
