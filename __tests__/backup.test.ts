import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  Platform: { OS: "web" },
}));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async () => null,
    setItem: async () => {},
  },
}));
vi.mock("expo-sqlite", () => ({
  openDatabaseAsync: async () => ({}),
}));
vi.mock("expo-file-system/legacy", () => ({}));
vi.mock("expo-document-picker", () => ({}));
vi.mock("expo-sharing", () => ({}));

import {
  BackupValidationError,
  exportDatasetCsv,
  KeyValueBackupAdapter,
  validateBackupPayload,
} from "../src/core/backup/backupService";
import { KeyValueEconomyRepository } from "../src/core/database/economyRepository";
import { KeyValueEggRepository } from "../src/core/database/eggRepository";
import {
  KeyValueFlockRepository,
  type KeyValueStore,
} from "../src/core/database/flockRepository";

class InMemoryStore implements KeyValueStore {
  public map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
}

describe("FLOCK Phase 8: Backups, Restore & CSV/JSON Export", () => {
  it("creates a full backup, restores it after data loss, and saves a safety backup", async () => {
    const store = new InMemoryStore();
    const flockRepo = new KeyValueFlockRepository(store);
    const eggRepo = new KeyValueEggRepository(store);
    const econRepo = new KeyValueEconomyRepository(store);
    const backup = new KeyValueBackupAdapter(store);

    const coop = await flockRepo.createCoop({
      name: "Gallinero Backup",
      capacity: 20,
      managementMode: "hybrid",
    });
    await eggRepo.createCollection({
      coopId: coop.id,
      collectedAt: "2026-12-10",
      quantity: 12,
    });
    const buyer = await econRepo.createBuyer({ name: "Cliente Backup" });
    await econRepo.createSale(
      {
        buyerId: buyer.id,
        soldAt: "2026-12-10",
        eggQuantity: 12,
        unitPackSize: 12,
        unitPackPriceCents: 250,
      },
      eggRepo
    );

    const payload = await backup.createFullBackup();
    const rawJson = JSON.stringify(payload);
    const validated = validateBackupPayload(rawJson);
    expect(validated.data.coops.length).toBe(1);
    expect(validated.data.sales.length).toBe(1);

    // Wipe store to simulate data loss
    store.map.clear();
    expect((await flockRepo.listCoops(false)).length).toBe(0);

    // Restore
    await backup.restoreFullBackup(validated);
    expect((await flockRepo.listCoops(false)).length).toBe(1);
    expect((await eggRepo.listCollections({ includeDemo: false })).length).toBe(1);
    expect((await econRepo.listSales()).length).toBe(1);
    expect(store.map.has("flock:auto_safety_backup:v1")).toBe(true);
  });

  it("rejects invalid JSON, corrupted payloads, and incompatible versions", () => {
    expect(() => validateBackupPayload("{bad json")).toThrowError(
      BackupValidationError
    );

    expect(() =>
      validateBackupPayload(JSON.stringify({ format: "other", backupVersion: 1 }))
    ).toThrowError(BackupValidationError);

    expect(() =>
      validateBackupPayload(
        JSON.stringify({
          format: "flock-backup",
          backupVersion: 99,
          schemaVersion: 99,
          data: {},
        })
      )
    ).toThrowError(BackupValidationError);
  });

  it("imports non-duplicate records and exports CSV for all datasets", async () => {
    const store = new InMemoryStore();
    const flockRepo = new KeyValueFlockRepository(store);
    const backup = new KeyValueBackupAdapter(store);

    await flockRepo.createCoop({
      name: "Coop 1",
      capacity: 10,
      managementMode: "group",
    });

    const payload = await backup.createFullBackup();
    // Importing the same payload again should add 0 duplicate records
    const mergeRes = await backup.importNonDuplicateData(payload);
    expect(mergeRes.addedRecords).toBe(0);
    expect((await flockRepo.listCoops(false)).length).toBe(1);

    // CSV exports
    expect(exportDatasetCsv("sales", payload)).toContain("id,soldAt");
    expect(exportDatasetCsv("expenses", payload)).toContain("id,incurredAt");
    expect(exportDatasetCsv("buyers", payload)).toContain("id,name");
    expect(exportDatasetCsv("production", payload)).toContain("id,collectedAt");
    expect(exportDatasetCsv("inventory", payload)).toContain("eggs_available");
    expect(exportDatasetCsv("stats", payload)).toContain("eggs_total");
    expect(exportDatasetCsv("economic_report", payload)).toContain(
      "collected_income_eur"
    );
  });
});
