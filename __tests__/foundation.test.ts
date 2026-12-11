import { describe, expect, it } from "vitest";
import { createDemoDataset } from "../src/core/database/demoSeed";
import type { DatabaseDriver, SqlBindValue, SqlRunResult } from "../src/core/database/driver";
import { LATEST_SCHEMA_VERSION, runMigrations } from "../src/core/database/migrations";
import { DEFAULT_APP_SETTINGS, DEFAULT_EGG_PRICING } from "../src/core/models";
import { formatCents } from "../src/core/utils/formatting";
import { en } from "../src/i18n/locales/en";
import { es } from "../src/i18n/locales/es";
import { eu } from "../src/i18n/locales/eu";
import { fr } from "../src/i18n/locales/fr";

class MockDatabaseDriver implements DatabaseDriver {
  public userVersion = 0;
  public executedStatements: string[] = [];

  async execAsync(sql: string): Promise<void> {
    this.executedStatements.push(sql);
    const match = /PRAGMA user_version = (\d+);/i.exec(sql);
    if (match) {
      this.userVersion = Number(match[1]);
    }
  }

  async runAsync(_sql: string, _params?: SqlBindValue[]): Promise<SqlRunResult> {
    return { changes: 1, lastInsertRowId: 1 };
  }

  async getAllAsync<T>(_sql: string, _params?: SqlBindValue[]): Promise<T[]> {
    return [];
  }

  async getFirstAsync<T>(sql: string, _params?: SqlBindValue[]): Promise<T | null> {
    if (sql.includes("PRAGMA user_version")) {
      return { user_version: this.userVersion } as T;
    }
    return null;
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }
}

describe("FLOCK Phase 1 Foundation", () => {
  it("runs SQLite migrations idempotently to the latest schema version", async () => {
    const driver = new MockDatabaseDriver();
    const versionAfterFirst = await runMigrations(driver);
    expect(versionAfterFirst).toBe(LATEST_SCHEMA_VERSION);
    expect(driver.executedStatements.some((s) => s.includes("CREATE TABLE IF NOT EXISTS coops"))).toBe(
      true
    );
    expect(driver.executedStatements.some((s) => s.includes("CREATE TABLE IF NOT EXISTS sales"))).toBe(
      true
    );
    expect(
      driver.executedStatements.some((s) =>
        s.includes("CREATE TABLE IF NOT EXISTS medicine_kit_items")
      )
    ).toBe(true);
    expect(
      driver.executedStatements.some((s) =>
        s.includes("CREATE TABLE IF NOT EXISTS medicine_kit_usage")
      )
    ).toBe(true);
    expect(
      driver.executedStatements.some((s) =>
        s.includes("CREATE TABLE IF NOT EXISTS feed_inventory_movements")
      )
    ).toBe(true);
    expect(
      driver.executedStatements.some((s) =>
        s.includes("CREATE TABLE IF NOT EXISTS water_care_logs")
      )
    ).toBe(true);

    const countAfterFirst = driver.executedStatements.length;
    const versionAfterSecond = await runMigrations(driver);
    expect(versionAfterSecond).toBe(LATEST_SCHEMA_VERSION);
    expect(driver.executedStatements.length).toBe(countAfterFirst);
  });

  it("configures default egg pricing at 12 eggs = 2.50 EUR", () => {
    expect(DEFAULT_EGG_PRICING.packSize).toBe(12);
    expect(DEFAULT_EGG_PRICING.packPriceCents).toBe(250);
    expect(DEFAULT_EGG_PRICING.currency).toBe("EUR");
    expect(DEFAULT_APP_SETTINGS.eggPricing).toEqual(DEFAULT_EGG_PRICING);
    expect(formatCents(250, "es")).toContain("2,50");
  });

  it("provides complete translations for es, fr, en, and eu", () => {
    const locales = { es, fr, en, eu };
    const collectKeys = (obj: Record<string, unknown>, prefix = ""): string[] =>
      Object.entries(obj).flatMap(([k, v]) => {
        const key = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === "object" && !Array.isArray(v)) {
          return collectKeys(v as Record<string, unknown>, key);
        }
        expect(typeof v).toBe("string");
        expect((v as string).trim().length).toBeGreaterThan(0);
        return [key];
      });

    const baseKeys = collectKeys(es as unknown as Record<string, unknown>).sort();
    for (const [code, dict] of Object.entries(locales)) {
      const keys = collectKeys(dict as unknown as Record<string, unknown>).sort();
      expect(keys, `Locale ${code} key mismatch`).toEqual(baseKeys);
    }
  });

  it("creates clearly tagged demo records without mixing real IDs", () => {
    const demo = createDemoDataset();
    expect(demo.coops.length).toBeGreaterThan(0);
    expect(demo.coops.every((c) => c.id.startsWith("demo-"))).toBe(true);
    expect(demo.eggCollections.every((e) => e.id.startsWith("demo-"))).toBe(true);
    expect(demo.reminders.every((r) => r.id.startsWith("demo-"))).toBe(true);
  });
});
