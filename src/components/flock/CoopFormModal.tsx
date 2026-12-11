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
import type { Coop, ManagementMode } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { SegmentedControl } from "../ui/SegmentedControl";

export interface CoopFormValues {
  name: string;
  capacity: number;
  locationNote: string;
  managementMode: ManagementMode;
  notes: string;
}

interface CoopFormModalProps {
  visible: boolean;
  initialCoop?: Coop | null;
  defaultMode: ManagementMode;
  errorMessage?: string | null;
  onSubmit: (values: CoopFormValues) => Promise<void>;
  onClose: () => void;
}

export function CoopFormModal({
  visible,
  initialCoop,
  defaultMode,
  errorMessage,
  onSubmit,
  onClose,
}: CoopFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("20");
  const [locationNote, setLocationNote] = useState("");
  const [managementMode, setManagementMode] = useState<ManagementMode>(defaultMode);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(initialCoop?.name ?? "");
      setCapacity(String(initialCoop?.capacity ?? 20));
      setLocationNote(initialCoop?.locationNote ?? "");
      setManagementMode(initialCoop?.managementMode ?? defaultMode);
      setNotes(initialCoop?.notes ?? "");
    }
  }, [visible, initialCoop, defaultMode]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit({
        name,
        capacity: Number.parseInt(capacity, 10) || 0,
        locationNote,
        managementMode,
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
                {initialCoop ? t.flock.editCoop : t.flock.newCoop}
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
                  {t.flock.coopNameLabel}
                </Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder={t.flock.coopNameLabel}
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

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.flock.coopCapacityLabel}
                </Text>
                <TextInput
                  value={capacity}
                  onChangeText={setCapacity}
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

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.flock.coopLocationLabel}
                </Text>
                <TextInput
                  value={locationNote}
                  onChangeText={setLocationNote}
                  placeholder={t.flock.coopLocationLabel}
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

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.flock.coopModeLabel}
                </Text>
                <SegmentedControl<ManagementMode>
                  value={managementMode}
                  onChange={setManagementMode}
                  options={[
                    { value: "group", label: t.settings.modeGroup },
                    { value: "individual", label: t.settings.modeIndividual },
                    { value: "hybrid", label: t.settings.modeHybrid },
                  ]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.flock.coopDescriptionLabel}
                </Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  numberOfLines={3}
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
    maxHeight: "88%",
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
  multiline: {
    minHeight: 76,
    textAlignVertical: "top",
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
