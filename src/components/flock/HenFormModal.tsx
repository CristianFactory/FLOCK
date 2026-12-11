import * as ImagePicker from "expo-image-picker";
import { Camera, X } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { BirdSex, Coop, FlockGroup, Hen, HenStatus } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export interface HenFormValues {
  coopId: string;
  groupId: string | null;
  ringCode: string;
  name: string;
  photoUri: string | null;
  breed: string;
  sex: BirdSex;
  status: HenStatus;
  approxAgeMonths: number | null;
  hatchDate: string;
  acquiredAt: string;
  notes: string;
}

interface HenFormModalProps {
  visible: boolean;
  initialHen?: Hen | null;
  coops: Coop[];
  groups: FlockGroup[];
  defaultCoopId?: string;
  errorMessage?: string | null;
  onSubmit: (values: HenFormValues) => Promise<void>;
  onClose: () => void;
}

const SEXES: BirdSex[] = ["female", "male", "unknown"];
const STATUSES: HenStatus[] = ["active", "sick", "deceased", "sold"];

export function HenFormModal({
  visible,
  initialHen,
  coops,
  groups,
  defaultCoopId,
  errorMessage,
  onSubmit,
  onClose,
}: HenFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();

  const [coopId, setCoopId] = useState(defaultCoopId ?? coops[0]?.id ?? "");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [ringCode, setRingCode] = useState("");
  const [name, setName] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [breed, setBreed] = useState("");
  const [sex, setSex] = useState<BirdSex>("female");
  const [status, setStatus] = useState<HenStatus>("active");
  const [approxAge, setApproxAge] = useState("");
  const [hatchDate, setHatchDate] = useState("");
  const [acquiredAt, setAcquiredAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setCoopId(initialHen?.coopId ?? defaultCoopId ?? coops[0]?.id ?? "");
      setGroupId(initialHen?.groupId ?? null);
      setRingCode(initialHen?.ringCode ?? "");
      setName(initialHen?.name ?? "");
      setPhotoUri(initialHen?.photoUri ?? null);
      setBreed(initialHen?.breed ?? "");
      setSex(initialHen?.sex ?? "female");
      setStatus(initialHen?.status ?? "active");
      setApproxAge(
        initialHen?.approxAgeMonths !== null && initialHen?.approxAgeMonths !== undefined
          ? String(initialHen.approxAgeMonths)
          : ""
      );
      setHatchDate(initialHen?.hatchDate ?? "");
      setAcquiredAt(initialHen?.acquiredAt ?? new Date().toISOString().slice(0, 10));
      setNotes(initialHen?.notes ?? "");
    }
  }, [visible, initialHen, defaultCoopId, coops]);

  const coopGroups = groups.filter((g) => g.coopId === coopId);

  const handlePickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setPhotoUri(res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const parsedAge = Number.parseInt(approxAge, 10);
      await onSubmit({
        coopId,
        groupId,
        ringCode,
        name,
        photoUri,
        breed,
        sex,
        status,
        approxAgeMonths: Number.isFinite(parsedAge) && parsedAge >= 0 ? parsedAge : null,
        hatchDate,
        acquiredAt,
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
                {initialHen ? t.flock.editHen : t.flock.newHen}
              </Text>

              {errorMessage ? (
                <View style={[styles.errorBox, { backgroundColor: palette.dangerSoft }]}>
                  <Text style={[styles.errorText, { color: palette.danger }]}>
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              {/* Photo */}
              <View style={styles.photoRow}>
                {photoUri ? (
                  <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                ) : (
                  <View
                    style={[
                      styles.photoPlaceholder,
                      { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                    ]}
                  >
                    <Camera size={22} color={palette.textMuted} />
                  </View>
                )}
                <View style={styles.photoActions}>
                  <Pressable
                    onPress={handlePickPhoto}
                    style={[
                      styles.smallButton,
                      { backgroundColor: palette.primarySoft, borderColor: palette.primary },
                    ]}
                  >
                    <Text style={[styles.smallButtonText, { color: palette.primary }]}>
                      {t.flock.pickPhoto}
                    </Text>
                  </Pressable>
                  {photoUri ? (
                    <Pressable
                      onPress={() => setPhotoUri(null)}
                      style={[
                        styles.smallButton,
                        { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
                      ]}
                    >
                      <X size={14} color={palette.danger} />
                      <Text style={[styles.smallButtonText, { color: palette.danger }]}>
                        {t.flock.removePhoto}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <View style={styles.row}>
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.flock.henRingLabel}
                  </Text>
                  <TextInput
                    value={ringCode}
                    onChangeText={setRingCode}
                    placeholder="FL-01"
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
                    {t.flock.henNameLabel}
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
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.flock.henBreedLabel}
                </Text>
                <TextInput
                  value={breed}
                  onChangeText={setBreed}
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

              {/* Coop selector */}
              {coops.length > 0 ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.flock.henCoopLabel}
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

              {/* Group selector */}
              {coopGroups.length > 0 ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.flock.henGroupLabel}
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
                        {t.flock.henNoGroup}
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

              {/* Status */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.flock.henStatusLabel}
                </Text>
                <View style={styles.chips}>
                  {STATUSES.map((st) => {
                    const selected = status === st;
                    return (
                      <Pressable
                        key={st}
                        onPress={() => setStatus(st)}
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
                          {t.flock.henStatuses[st]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Sex */}
              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.flock.henSexLabel}
                </Text>
                <View style={styles.chips}>
                  {SEXES.map((sx) => {
                    const selected = sex === sx;
                    return (
                      <Pressable
                        key={sx}
                        onPress={() => setSex(sx)}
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
                          {t.flock.sexes[sx]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.row}>
                <View style={[styles.field, styles.half]}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {t.flock.henAgeMonthsLabel}
                  </Text>
                  <TextInput
                    value={approxAge}
                    onChangeText={setApproxAge}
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
                    {t.flock.henAcquiredLabel}
                  </Text>
                  <TextInput
                    value={acquiredAt}
                    onChangeText={setAcquiredAt}
                    placeholder="2026-01-15"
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

              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.flock.henHatchDateLabel}
                </Text>
                <TextInput
                  value={hatchDate}
                  onChangeText={setHatchDate}
                  placeholder="2025-04-10"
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
                  {t.flock.henNotesLabel}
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
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  photoPreview: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.lg,
  },
  photoPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  photoActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
    flex: 1,
  },
  smallButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 3,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  smallButtonText: {
    fontSize: 12,
    fontWeight: "700",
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
  multiline: {
    minHeight: 68,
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
