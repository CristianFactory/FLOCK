import { useRouter } from "expo-router";
import { Bell, Check, Database, Download, FileSpreadsheet, Plus, Upload, X } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ConfirmDeleteModal } from "../../components/flock/ConfirmDeleteModal";
import { Card } from "../../components/ui/Card";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import {
  backupAdapter,
  BackupValidationError,
  exportDatasetCsv,
  pickBackupJsonFile,
  saveExportedFile,
  validateBackupPayload,
  type ExportDatasetKind,
  type FlockBackupPayload,
  type LastBackupMeta,
} from "../../core/backup/backupService";
import type {
  CurrencyCode,
  DateFormatPreference,
  ManagementMode,
  SupportedLocale,
  ThemePreference,
  WeightUnitPreference,
} from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { formatDateShort } from "../../core/utils/formatting";
import { SUPPORTED_LANGUAGES, useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

export default function SettingsScreen() {
  const router = useRouter();
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { settings, updateSettings, setDemoDataEnabled, refreshSummary } = useFlockApp();

  const [farmNameInput, setFarmNameInput] = useState(settings.farmName ?? "");
  const [thresholdInput, setThresholdInput] = useState(
    String(settings.defaultFeedThreshold ?? 5)
  );
  const [newExpCat, setNewExpCat] = useState("");
  const [newFeedType, setNewFeedType] = useState("");
  const [packSizeInput, setPackSizeInput] = useState(String(settings.eggPricing.packSize));
  const [packPriceInput, setPackPriceInput] = useState(
    (settings.eggPricing.packPriceCents / 100).toFixed(2).replace(".", ",")
  );
  const [savedToast, setSavedToast] = useState(false);

  const [lastBackup, setLastBackup] = useState<LastBackupMeta | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [pendingRestorePayload, setPendingRestorePayload] =
    useState<FlockBackupPayload | null>(null);

  useEffect(() => {
    backupAdapter.getLastBackupMeta().then(setLastBackup).catch(() => {});
  }, []);

  useEffect(() => {
    setPackSizeInput(String(settings.eggPricing.packSize));
    setPackPriceInput(
      (settings.eggPricing.packPriceCents / 100).toFixed(2).replace(".", ",")
    );
  }, [settings.eggPricing.packPriceCents, settings.eggPricing.packSize]);

  const handleSavePricing = async () => {
    const parsedSize = Math.max(1, Number.parseInt(packSizeInput, 10) || 12);
    const normalizedPrice = Number.parseFloat(packPriceInput.replace(",", "."));
    const parsedCents = Number.isFinite(normalizedPrice) && normalizedPrice >= 0
      ? Math.round(normalizedPrice * 100)
      : 250;

    await updateSettings({
      eggPricing: {
        packSize: parsedSize,
        packPriceCents: parsedCents,
        currency: settings.currency ?? "EUR",
      },
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleSaveFarm = async () => {
    const parsedThreshold = Math.max(
      0,
      Number.parseFloat(thresholdInput.replace(",", ".")) || 5
    );
    await updateSettings({
      farmName: farmNameInput.trim(),
      defaultFeedThreshold: parsedThreshold,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleAddCustomItem = async (
    kind: "expense" | "feed",
    value: string,
    clear: () => void
  ) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (kind === "expense") {
      if (settings.customExpenseCategories.includes(trimmed)) return;
      await updateSettings({
        customExpenseCategories: [...settings.customExpenseCategories, trimmed],
      });
    } else {
      if (settings.customFeedTypes.includes(trimmed)) return;
      await updateSettings({
        customFeedTypes: [...settings.customFeedTypes, trimmed],
      });
    }
    clear();
  };

  const mapBackupErr = (err: unknown): string => {
    if (err instanceof BackupValidationError) {
      if (err.code === "BACKUP_INVALID_JSON") return t.backup.errors.invalidJson;
      if (err.code === "BACKUP_INCOMPATIBLE_VERSION")
        return t.backup.errors.incompatibleVersion;
      if (err.code === "BACKUP_CORRUPTED") return t.backup.errors.corrupted;
    }
    return t.backup.errors.generic;
  };

  const handleCreateBackup = async () => {
    setBackupError(null);
    setBackupMessage(null);
    try {
      const payload = await backupAdapter.createFullBackup();
      const json = JSON.stringify(payload, null, 2);
      const filename = `flock-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const res = await saveExportedFile(filename, json, "application/json");
      if (res.saved) {
        const meta: LastBackupMeta = {
          exportedAt: payload.exportedAt,
          sizeBytes: res.sizeBytes,
        };
        await backupAdapter.saveLastBackupMeta(meta);
        setLastBackup(meta);
        setBackupMessage(t.backup.backupSuccess);
      }
    } catch (err) {
      setBackupError(mapBackupErr(err));
    }
  };

  const handlePickRestore = async (mergeOnly: boolean) => {
    setBackupError(null);
    setBackupMessage(null);
    try {
      const raw = await pickBackupJsonFile();
      if (!raw) return;
      const payload = validateBackupPayload(raw);
      if (mergeOnly) {
        await backupAdapter.importNonDuplicateData(payload);
        await refreshSummary();
        setBackupMessage(t.backup.importSuccess);
      } else {
        setPendingRestorePayload(payload);
      }
    } catch (err) {
      setBackupError(mapBackupErr(err));
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestorePayload) return;
    try {
      await backupAdapter.restoreFullBackup(pendingRestorePayload);
      setPendingRestorePayload(null);
      await refreshSummary();
      setBackupMessage(t.backup.restoreSuccess);
    } catch (err) {
      setPendingRestorePayload(null);
      setBackupError(mapBackupErr(err));
    }
  };

  const handleExportCsv = async (kind: ExportDatasetKind) => {
    setBackupError(null);
    setBackupMessage(null);
    try {
      const payload = await backupAdapter.createFullBackup();
      const csv = exportDatasetCsv(kind, payload);
      const filename = `flock-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
      const res = await saveExportedFile(filename, csv, "text/csv");
      if (res.saved) {
        setBackupMessage(t.backup.backupSuccess);
      }
    } catch (err) {
      setBackupError(mapBackupErr(err));
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.text }]}>{t.settings.title}</Text>
        <Text style={[styles.subtitle, { color: palette.textMuted }]}>
          {t.settings.subtitle}
        </Text>
      </View>

      {/* Farm & Formats */}
      <View style={styles.section}>
        <SectionHeader title={t.settings.farmSection} />
        <Card>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t.settings.farmNameLabel}
            </Text>
            <TextInput
              value={farmNameInput}
              onChangeText={setFarmNameInput}
              placeholder={t.settings.farmNamePlaceholder}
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

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t.settings.currencyLabel}
            </Text>
            <SegmentedControl<CurrencyCode>
              value={settings.currency ?? "EUR"}
              onChange={(currency) => updateSettings({ currency })}
              options={[
                { value: "EUR", label: "EUR (€)" },
                { value: "USD", label: "USD ($)" },
                { value: "GBP", label: "GBP (£)" },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t.settings.dateFormatLabel}
            </Text>
            <SegmentedControl<DateFormatPreference>
              value={settings.dateFormat ?? "DD/MM/YYYY"}
              onChange={(dateFormat) => updateSettings({ dateFormat })}
              options={[
                { value: "DD/MM/YYYY", label: "DD/MM/YYYY" },
                { value: "YYYY-MM-DD", label: "YYYY-MM-DD" },
                { value: "MM/DD/YYYY", label: "MM/DD/YYYY" },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t.settings.weightUnitLabel}
            </Text>
            <SegmentedControl<WeightUnitPreference>
              value={settings.weightUnit ?? "kg"}
              onChange={(weightUnit) => updateSettings({ weightUnit })}
              options={[
                { value: "kg", label: "kg" },
                { value: "g", label: "g" },
                { value: "lb", label: "lb" },
              ]}
            />

            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t.settings.defaultThresholdLabel}
            </Text>
            <TextInput
              value={thresholdInput}
              onChangeText={setThresholdInput}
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

            <Pressable
              onPress={handleSaveFarm}
              style={[styles.saveButton, { backgroundColor: palette.primary, alignSelf: "flex-start" }]}
            >
              <Text style={[styles.saveButtonText, { color: palette.onPrimary }]}>
                {t.settings.saveGeneralButton}
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>

      {/* Customization */}
      <View style={styles.section}>
        <SectionHeader title={t.settings.customizationSection} />
        <Card>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t.settings.customExpenseCategoriesLabel}
            </Text>
            <View style={styles.inlineAddRow}>
              <TextInput
                value={newExpCat}
                onChangeText={setNewExpCat}
                placeholder={t.settings.addItemPlaceholder}
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: palette.surfaceMuted,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
              />
              <Pressable
                onPress={() =>
                  handleAddCustomItem("expense", newExpCat, () => setNewExpCat(""))
                }
                style={[styles.inlineAddBtn, { backgroundColor: palette.primary }]}
              >
                <Plus size={16} color={palette.onPrimary} />
              </Pressable>
            </View>
            {settings.customExpenseCategories.length > 0 ? (
              <View style={styles.tagWrap}>
                {settings.customExpenseCategories.map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() =>
                      updateSettings({
                        customExpenseCategories:
                          settings.customExpenseCategories.filter((c) => c !== cat),
                      })
                    }
                    style={[
                      styles.tagChip,
                      { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.tagText, { color: palette.text }]}>{cat}</Text>
                    <X size={12} color={palette.textMuted} />
                  </Pressable>
                ))}
              </View>
            ) : null}

            <Text style={[styles.fieldLabel, { color: palette.textSecondary, marginTop: SPACING.sm }]}>
              {t.settings.customFeedTypesLabel}
            </Text>
            <View style={styles.inlineAddRow}>
              <TextInput
                value={newFeedType}
                onChangeText={setNewFeedType}
                placeholder={t.settings.addItemPlaceholder}
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: palette.surfaceMuted,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
              />
              <Pressable
                onPress={() =>
                  handleAddCustomItem("feed", newFeedType, () => setNewFeedType(""))
                }
                style={[styles.inlineAddBtn, { backgroundColor: palette.primary }]}
              >
                <Plus size={16} color={palette.onPrimary} />
              </Pressable>
            </View>
            {settings.customFeedTypes.length > 0 ? (
              <View style={styles.tagWrap}>
                {settings.customFeedTypes.map((ft) => (
                  <Pressable
                    key={ft}
                    onPress={() =>
                      updateSettings({
                        customFeedTypes: settings.customFeedTypes.filter((f) => f !== ft),
                      })
                    }
                    style={[
                      styles.tagChip,
                      { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.tagText, { color: palette.text }]}>{ft}</Text>
                    <X size={12} color={palette.textMuted} />
                  </Pressable>
                ))}
              </View>
            ) : null}

            <Pressable
              onPress={() => router.push("/(tabs)/reminders")}
              style={[
                styles.backupSecondaryBtn,
                {
                  backgroundColor: palette.primarySoft,
                  borderColor: palette.primary,
                  marginTop: SPACING.sm,
                },
              ]}
            >
              <Bell size={14} color={palette.primary} />
              <Text style={[styles.backupSecText, { color: palette.primary }]}>
                {t.settings.openRemindersButton}
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>

      {/* Appearance */}
      <View style={styles.section}>
        <SectionHeader title={t.settings.appearanceSection} />
        <Card>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t.settings.themeLabel}
            </Text>
            <SegmentedControl<ThemePreference>
              value={settings.theme}
              onChange={(theme) => updateSettings({ theme })}
              options={[
                { value: "light", label: t.settings.themeLight },
                { value: "dark", label: t.settings.themeDark },
                { value: "system", label: t.settings.themeSystem },
              ]}
            />
          </View>
        </Card>
      </View>

      {/* Language */}
      <View style={styles.section}>
        <SectionHeader title={t.settings.languageSection} />
        <Card>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t.settings.languageLabel}
            </Text>
            <View style={styles.langGrid}>
              {SUPPORTED_LANGUAGES.map((lang) => {
                const selected = settings.locale === lang.code;
                return (
                  <Pressable
                    key={lang.code}
                    onPress={() => updateSettings({ locale: lang.code as SupportedLocale })}
                    style={({ pressed }) => [
                      styles.langButton,
                      {
                        backgroundColor: selected
                          ? palette.primary
                          : palette.surfaceMuted,
                        borderColor: selected ? palette.primary : palette.border,
                      },
                      pressed && !selected && { opacity: 0.75 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.langText,
                        { color: selected ? palette.onPrimary : palette.text },
                      ]}
                    >
                      {lang.nativeName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Card>
      </View>

      {/* Management Mode */}
      <View style={styles.section}>
        <SectionHeader title={t.settings.managementSection} />
        <Card>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              {t.settings.managementModeLabel}
            </Text>
            <SegmentedControl<ManagementMode>
              value={settings.defaultManagementMode}
              onChange={(defaultManagementMode) =>
                updateSettings({ defaultManagementMode })
              }
              options={[
                { value: "group", label: t.settings.modeGroup },
                { value: "individual", label: t.settings.modeIndividual },
                { value: "hybrid", label: t.settings.modeHybrid },
              ]}
            />
          </View>
        </Card>
      </View>

      {/* Initial Egg Pricing */}
      <View style={styles.section}>
        <SectionHeader title={t.settings.economySection} />
        <Card>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: palette.text }]}>
              {t.settings.eggPricingLabel}
            </Text>
            <Text style={[styles.hint, { color: palette.textMuted }]}>
              {t.settings.eggPricingHint}
            </Text>
            <View style={styles.inputRow}>
              <View style={styles.inputCol}>
                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                  {t.settings.packSizeLabel}
                </Text>
                <TextInput
                  value={packSizeInput}
                  onChangeText={setPackSizeInput}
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
              <View style={styles.inputCol}>
                <Text style={[styles.inputLabel, { color: palette.textSecondary }]}>
                  {t.settings.packPriceLabel}
                </Text>
                <TextInput
                  value={packPriceInput}
                  onChangeText={setPackPriceInput}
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
            <View style={styles.saveRow}>
              <Pressable
                onPress={handleSavePricing}
                style={({ pressed }) => [
                  styles.saveButton,
                  { backgroundColor: palette.primary },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={[styles.saveButtonText, { color: palette.onPrimary }]}>
                  {t.settings.savePricingButton}
                </Text>
              </Pressable>
              {savedToast ? (
                <View style={styles.savedRow}>
                  <Check size={15} color={palette.success} />
                  <Text style={[styles.savedText, { color: palette.success }]}>
                    {t.settings.pricingSavedFeedback}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </Card>
      </View>

      {/* Demo Data */}
      <View style={styles.section}>
        <SectionHeader title={t.settings.dataSection} />
        <Card>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: palette.text }]}>
              {t.settings.demoDataLabel}
            </Text>
            <Text style={[styles.hint, { color: palette.textSecondary }]}>
              {t.settings.demoDataDescription}
            </Text>
            <SegmentedControl<"on" | "off">
              value={settings.demoDataEnabled ? "on" : "off"}
              onChange={(val) => setDemoDataEnabled(val === "on")}
              options={[
                { value: "on", label: t.settings.demoDataOn },
                { value: "off", label: t.settings.demoDataOff },
              ]}
            />
          </View>
        </Card>
      </View>

      {/* Backups & Restore */}
      <View style={styles.section}>
        <SectionHeader title={t.backup.sectionTitle} />
        <Card>
          <View style={styles.fieldGroup}>
            <Text style={[styles.hint, { color: palette.textSecondary }]}>
              {t.backup.lastBackupLabel}:{" "}
              {lastBackup
                ? `${formatDateShort(lastBackup.exportedAt.slice(0, 10), locale)} (${(
                    lastBackup.sizeBytes / 1024
                  ).toFixed(1)} KB)`
                : t.backup.neverBackedUp}
            </Text>

            {backupError ? (
              <Text style={[styles.feedbackErr, { color: palette.danger }]}>
                {backupError}
              </Text>
            ) : null}
            {backupMessage ? (
              <Text style={[styles.feedbackOk, { color: palette.success }]}>
                {backupMessage}
              </Text>
            ) : null}

            <Pressable
              onPress={handleCreateBackup}
              style={[styles.backupBtn, { backgroundColor: palette.primary }]}
            >
              <Download size={15} color={palette.onPrimary} />
              <Text style={[styles.backupBtnText, { color: palette.onPrimary }]}>
                {t.backup.createBackupButton}
              </Text>
            </Pressable>

            <View style={styles.backupRow}>
              <Pressable
                onPress={() => handlePickRestore(false)}
                style={[
                  styles.backupSecondaryBtn,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}
              >
                <Upload size={14} color={palette.text} />
                <Text style={[styles.backupSecText, { color: palette.text }]}>
                  {t.backup.restoreBackupButton}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handlePickRestore(true)}
                style={[
                  styles.backupSecondaryBtn,
                  { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                ]}
              >
                <Upload size={14} color={palette.primary} />
                <Text style={[styles.backupSecText, { color: palette.primary }]}>
                  {t.backup.importMergeButton}
                </Text>
              </Pressable>
            </View>
          </View>
        </Card>
      </View>

      {/* CSV Exports */}
      <View style={styles.section}>
        <SectionHeader title={t.backup.exportSectionTitle} />
        <Card>
          <View style={styles.fieldGroup}>
            <Text style={[styles.hint, { color: palette.textMuted }]}>
              {t.backup.exportFormatsHint}
            </Text>
            <View style={styles.csvGrid}>
              {(
                [
                  "sales",
                  "expenses",
                  "buyers",
                  "production",
                  "inventory",
                  "stats",
                  "economic_report",
                ] as ExportDatasetKind[]
              ).map((kind) => (
                <Pressable
                  key={kind}
                  onPress={() => handleExportCsv(kind)}
                  style={[
                    styles.csvChip,
                    { backgroundColor: palette.surfaceMuted, borderColor: palette.border },
                  ]}
                >
                  <FileSpreadsheet size={13} color={palette.primary} />
                  <Text style={[styles.csvChipText, { color: palette.text }]}>
                    {t.backup.datasets[kind]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Card>
      </View>

      {/* Storage Info */}
      <View style={styles.section}>
        <SectionHeader title={t.settings.storageSection} />
        <Card variant="muted">
          <View style={styles.infoList}>
            <View style={styles.infoRow}>
              <View style={styles.infoLeft}>
                <Database size={14} color={palette.primary} />
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                  {t.settings.storageEngineLabel}
                </Text>
              </View>
              <Text style={[styles.infoValue, { color: palette.text }]}>
                {Platform.OS === "web"
                  ? t.settings.storageEngineWeb
                  : t.settings.storageEngineSqlite}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                {t.settings.schemaVersionLabel}
              </Text>
              <Text style={[styles.infoValue, { color: palette.text }]}>
                v{settings.schemaVersion}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                {t.settings.offlineStatusLabel}
              </Text>
              <Text style={[styles.infoValue, { color: palette.success }]}>
                {t.settings.offlineStatusValue}
              </Text>
            </View>
          </View>
        </Card>
      </View>

      <ConfirmDeleteModal
        visible={Boolean(pendingRestorePayload)}
        title={t.backup.restoreConfirmTitle}
        message={t.backup.restoreConfirmBody}
        confirmLabel={t.backup.restoreBackupButton}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingRestorePayload(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 4,
    paddingTop: SPACING.xs,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
  },
  section: {
    gap: SPACING.sm,
  },
  fieldGroup: {
    gap: SPACING.sm,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
  },
  langGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  langButton: {
    width: "48%",
    paddingVertical: SPACING.sm + 2,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: "center",
  },
  langText: {
    fontSize: 14,
    fontWeight: "600",
  },
  inputRow: {
    flexDirection: "row",
    gap: SPACING.md,
    marginTop: SPACING.xs,
  },
  inputCol: {
    flex: 1,
    gap: 4,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    fontSize: 15,
    fontWeight: "600",
  },
  saveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    marginTop: SPACING.xs,
  },
  saveButton: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.full,
  },
  saveButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  savedText: {
    fontSize: 13,
    fontWeight: "600",
  },
  infoList: {
    gap: SPACING.sm,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.md,
  },
  infoLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 13,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },
  feedbackErr: {
    fontSize: 13,
    fontWeight: "600",
  },
  feedbackOk: {
    fontSize: 13,
    fontWeight: "600",
  },
  backupBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: SPACING.sm + 4,
    borderRadius: RADIUS.full,
  },
  backupBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  backupRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  backupSecondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  backupSecText: {
    fontSize: 12,
    fontWeight: "700",
  },
  csvGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs + 2,
  },
  csvChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 3,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  csvChipText: {
    fontSize: 12,
    fontWeight: "600",
  },
  inlineAddRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    alignItems: "center",
  },
  inlineAddBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  tagWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs + 2,
  },
  tagChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 1,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
