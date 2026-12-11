import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  Platform: { OS: "android" },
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
  BACKUP_FORMAT,
  BACKUP_VERSION,
  BackupValidationError,
  SqliteBackupAdapter,
  type FlockBackupPayload,
} from "../src/core/backup/backupService";
import type {
  DatabaseDriver,
  SqlBindValue,
  SqlRunResult,
} from "../src/core/database/driver";
import type { KeyValueStore } from "../src/core/database/flockRepository";
import { LATEST_SCHEMA_VERSION } from "../src/core/database/migrations";
import { DEFAULT_APP_SETTINGS } from "../src/core/models";

class InMemoryKvStore implements KeyValueStore {
  public map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
}

class TransactionalMockSqliteDriver implements DatabaseDriver {
  public tables = new Map<string, Record<string, unknown>[]>();
  public failOnInsertTable: string | null = null;
  private snapshot: Map<string, Record<string, unknown>[]> | null = null;

  constructor() {
    const allTables = [
      "app_settings",
      "coops",
      "flock_groups",
      "hens",
      "egg_collections",
      "egg_inventory_movements",
      "health_records",
      "medicine_kit_items",
      "medicine_kit_usage",
      "feed_supplies",
      "feed_consumption_logs",
      "feed_inventory_movements",
      "water_care_logs",
      "buyers",
      "orders",
      "sales",
      "payments",
      "expenses",
      "reminders",
      "flock_history",
    ];
    for (const t of allTables) {
      this.tables.set(t, []);
    }
  }

  async execAsync(_sql: string): Promise<void> {}

  async runAsync(sql: string, params: SqlBindValue[] = []): Promise<SqlRunResult> {
    const delMatch = /^DELETE FROM (\w+)/i.exec(sql.trim());
    if (delMatch) {
      this.tables.set(delMatch[1], []);
      return { changes: 1, lastInsertRowId: 0 };
    }

    const insMatch = /^INSERT(?: OR IGNORE)? INTO (\w+)/i.exec(sql.trim());
    if (insMatch) {
      const table = insMatch[1];
      if (this.failOnInsertTable === table) {
        throw new Error(`Simulated SQLite constraint error on ${table}`);
      }
      const rows = this.tables.get(table) ?? [];
      if (table === "app_settings") {
        rows.splice(0, rows.length, {
          key: "flock:app_settings:v1",
          value: params[0],
          updated_at: params[1],
        });
      } else {
        rows.push({ id: params[0], rawParams: params });
      }
      this.tables.set(table, rows);
      return { changes: 1, lastInsertRowId: rows.length };
    }

    return { changes: 0, lastInsertRowId: 0 };
  }

  async getAllAsync<T>(sql: string): Promise<T[]> {
    const selMatch = /FROM (\w+)/i.exec(sql);
    if (!selMatch) return [];
    return (this.tables.get(selMatch[1]) ?? []) as T[];
  }

  async getFirstAsync<T>(sql: string): Promise<T | null> {
    const rows = await this.getAllAsync<T>(sql);
    return rows[0] ?? null;
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    // Take deep snapshot for real rollback simulation
    this.snapshot = new Map(
      Array.from(this.tables.entries()).map(([k, v]) => [k, [...v]])
    );
    try {
      await task();
      this.snapshot = null;
    } catch (err) {
      if (this.snapshot) {
        this.tables = this.snapshot;
        this.snapshot = null;
      }
      throw err;
    }
  }
}

function buildFullPayload(): FlockBackupPayload {
  const now = "2026-12-11T10:00:00.000Z";
  return {
    format: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,
    schemaVersion: LATEST_SCHEMA_VERSION,
    appVersion: "1.0.0",
    exportedAt: now,
    data: {
      settings: { ...DEFAULT_APP_SETTINGS, farmName: "Granja Test" },
      coops: [
        {
          id: "coop-1",
          name: "Norte",
          capacity: 20,
          managementMode: "hybrid",
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
      ],
      flockGroups: [
        {
          id: "group-1",
          coopId: "coop-1",
          name: "Ponedoras",
          breed: "Isa Brown",
          birdCount: 10,
          purpose: "laying",
          acquiredAt: "2026-10-01",
          createdAt: now,
          updatedAt: now,
        },
      ],
      hens: [
        {
          id: "hen-1",
          coopId: "coop-1",
          groupId: "group-1",
          ringCode: "FL-01",
          breed: "Isa Brown",
          sex: "female",
          status: "active",
          createdAt: now,
          updatedAt: now,
        },
      ],
      eggCollections: [
        {
          id: "egg-1",
          coopId: "coop-1",
          collectedAt: "2026-12-10",
          quantity: 12,
          brokenCount: 0,
          dirtyCount: 0,
          createdAt: now,
          updatedAt: now,
        },
      ],
      eggMovements: [
        {
          id: "mov-1",
          movementType: "sale",
          quantity: 12,
          occurredAt: "2026-12-10",
          referenceType: "sale",
          referenceId: "sale-1",
          createdAt: now,
        },
      ],
      healthRecords: [
        {
          id: "hlth-1",
          targetType: "hen",
          targetId: "hen-1",
          type: "treatment",
          title: "Cuidado",
          severity: "low",
          status: "active",
          recordedAt: "2026-12-10",
          createdAt: now,
          updatedAt: now,
        },
      ],
      medicineKitItems: [
        {
          id: "kit-1",
          name: "Antiséptico",
          quantity: 50,
          unit: "ml",
          lowStockThreshold: 10,
          createdAt: now,
          updatedAt: now,
        },
      ],
      medicineUsageLogs: [
        {
          id: "use-1",
          itemId: "kit-1",
          quantityUsed: 5,
          usedAt: "2026-12-10",
          createdAt: now,
        },
      ],
      feedSupplies: [
        {
          id: "feed-1",
          name: "Pienso",
          category: "layer_feed",
          quantity: 25,
          unit: "kg",
          lowStockThreshold: 5,
          costPerUnitCents: 60,
          createdAt: now,
          updatedAt: now,
        },
      ],
      feedConsumptionLogs: [
        {
          id: "fcon-1",
          supplyId: "feed-1",
          coopId: "coop-1",
          quantityUsed: 2,
          estimatedCostCents: 120,
          loggedAt: "2026-12-10",
          createdAt: now,
          updatedAt: now,
        },
      ],
      feedMovements: [
        {
          id: "fmov-1",
          supplyId: "feed-1",
          movementType: "purchase",
          quantityDelta: 25,
          totalCostCents: 1500,
          occurredAt: "2026-12-10",
          createdAt: now,
        },
      ],
      waterCareLogs: [
        {
          id: "wcare-1",
          coopId: "coop-1",
          careType: "water_check",
          loggedAt: "2026-12-10",
          createdAt: now,
        },
      ],
      buyers: [
        {
          id: "buy-1",
          name: "Panadería",
          createdAt: now,
          updatedAt: now,
        },
      ],
      orders: [
        {
          id: "ord-1",
          buyerId: "buy-1",
          orderDate: "2026-12-10",
          eggQuantity: 12,
          agreedTotalCents: 250,
          status: "delivered",
          createdAt: now,
          updatedAt: now,
        },
      ],
      sales: [
        {
          id: "sale-1",
          buyerId: "buy-1",
          orderId: "ord-1",
          soldAt: "2026-12-10",
          eggQuantity: 12,
          unitPackSize: 12,
          unitPackPriceCents: 250,
          totalCents: 250,
          paidCents: 250,
          paymentStatus: "paid",
          createdAt: now,
          updatedAt: now,
        },
      ],
      payments: [
        {
          id: "pay-1",
          buyerId: "buy-1",
          saleId: "sale-1",
          amountCents: 250,
          paidAt: "2026-12-10",
          method: "cash",
          createdAt: now,
          updatedAt: now,
        },
      ],
      expenses: [
        {
          id: "exp-1",
          category: "feed",
          title: "Pienso",
          amountCents: 1500,
          incurredAt: "2026-12-10",
          createdAt: now,
          updatedAt: now,
        },
      ],
      reminders: [
        {
          id: "rem-1",
          title: "Vacuna",
          category: "health",
          dueAt: "2026-12-20",
          frequency: "once",
          isCompleted: false,
          createdAt: now,
          updatedAt: now,
        },
      ],
      flockHistory: [
        {
          id: "hist-1",
          entityType: "coop",
          entityId: "coop-1",
          coopId: "coop-1",
          eventType: "created",
          summary: "Norte (20)",
          createdAt: now,
        },
      ],
    },
  };
}

describe("SqliteBackupAdapter full transactional restore", () => {
  it("restores all 19 entity tables plus app_settings and creates a safety backup", async () => {
    const driver = new TransactionalMockSqliteDriver();
    const safetyStore = new InMemoryKvStore();
    const adapter = new SqliteBackupAdapter(driver, safetyStore);

    const payload = buildFullPayload();
    await adapter.restoreFullBackup(payload);

    expect(driver.tables.get("coops")?.length).toBe(1);
    expect(driver.tables.get("flock_groups")?.length).toBe(1);
    expect(driver.tables.get("hens")?.length).toBe(1);
    expect(driver.tables.get("egg_collections")?.length).toBe(1);
    expect(driver.tables.get("egg_inventory_movements")?.length).toBe(1);
    expect(driver.tables.get("health_records")?.length).toBe(1);
    expect(driver.tables.get("medicine_kit_items")?.length).toBe(1);
    expect(driver.tables.get("medicine_kit_usage")?.length).toBe(1);
    expect(driver.tables.get("feed_supplies")?.length).toBe(1);
    expect(driver.tables.get("feed_consumption_logs")?.length).toBe(1);
    expect(driver.tables.get("feed_inventory_movements")?.length).toBe(1);
    expect(driver.tables.get("water_care_logs")?.length).toBe(1);
    expect(driver.tables.get("buyers")?.length).toBe(1);
    expect(driver.tables.get("orders")?.length).toBe(1);
    expect(driver.tables.get("sales")?.length).toBe(1);
    expect(driver.tables.get("payments")?.length).toBe(1);
    expect(driver.tables.get("expenses")?.length).toBe(1);
    expect(driver.tables.get("reminders")?.length).toBe(1);
    expect(driver.tables.get("flock_history")?.length).toBe(1);
    expect(driver.tables.get("app_settings")?.length).toBe(1);

    expect(safetyStore.map.has("flock:auto_safety_backup:v1")).toBe(true);
  });

  it("rolls back completely if an error occurs mid-restore without leaving partial data", async () => {
    const driver = new TransactionalMockSqliteDriver();
    const safetyStore = new InMemoryKvStore();
    const adapter = new SqliteBackupAdapter(driver, safetyStore);

    // Pre-populate existing coop
    driver.tables.set("coops", [{ id: "existing-coop" }]);
    driver.failOnInsertTable = "sales";

    const payload = buildFullPayload();
    await expect(adapter.restoreFullBackup(payload)).rejects.toThrow(
      "Simulated SQLite constraint error on sales"
    );

    // Rollback must preserve existing-coop and not leave partial tables
    expect(driver.tables.get("coops")?.length).toBe(1);
    expect(driver.tables.get("coops")?.[0].id).toBe("existing-coop");
    expect(driver.tables.get("flock_groups")?.length).toBe(0);
    expect(driver.tables.get("sales")?.length).toBe(0);
  });

  it("rejects corrupted or incompatible payloads without modifying existing data", async () => {
    const driver = new TransactionalMockSqliteDriver();
    const safetyStore = new InMemoryKvStore();
    const adapter = new SqliteBackupAdapter(driver, safetyStore);
    driver.tables.set("coops", [{ id: "existing-coop" }]);

    const badPayload = {
      ...buildFullPayload(),
      backupVersion: 99,
    };

    await expect(adapter.restoreFullBackup(badPayload)).rejects.toBeInstanceOf(
      BackupValidationError
    );
    expect(driver.tables.get("coops")?.length).toBe(1);
    expect(driver.tables.get("coops")?.[0].id).toBe("existing-coop");
  });
});
