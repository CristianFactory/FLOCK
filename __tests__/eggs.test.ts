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

import {
  computeProductionMetrics,
  EggValidationError,
  isoDateOffset,
  KeyValueEggRepository,
} from "../src/core/database/eggRepository";
import type { KeyValueStore } from "../src/core/database/flockRepository";

class InMemoryStore implements KeyValueStore {
  private map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
}

describe("FLOCK Phase 3: Egg Production & Inventory", () => {
  it("records, edits, persists, and computes daily/weekly/monthly/annual totals", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueEggRepository(store);

    const refDate = new Date("2026-12-10T12:00:00Z");
    const today = isoDateOffset(0, refDate);
    const twoDaysAgo = isoDateOffset(-2, refDate);
    const nineDaysAgo = isoDateOffset(-9, refDate);

    const c1 = await repo.createCollection({
      coopId: "coop-1",
      groupId: "group-1",
      collectedAt: today,
      collectedTime: "08:45",
      quantity: 14,
      brokenCount: 1,
      dirtyCount: 2,
    });
    await repo.createCollection({
      coopId: "coop-1",
      groupId: "group-1",
      collectedAt: twoDaysAgo,
      quantity: 12,
    });
    await repo.createCollection({
      coopId: "coop-2",
      collectedAt: nineDaysAgo,
      quantity: 13,
    });

    await repo.updateCollection(c1.id, { quantity: 15 });

    // Simulate restart
    const repoAfterRestart = new KeyValueEggRepository(store);
    const all = await repoAfterRestart.listCollections({ includeDemo: false });
    expect(all.length).toBe(3);

    const metrics = computeProductionMetrics(
      all,
      [
        {
          id: "coop-1",
          name: "Norte",
          capacity: 20,
          managementMode: "group",
          isActive: true,
          createdAt: "",
          updatedAt: "",
        },
        {
          id: "coop-2",
          name: "Sur",
          capacity: 15,
          managementMode: "group",
          isActive: true,
          createdAt: "",
          updatedAt: "",
        },
      ],
      [],
      refDate
    );

    expect(metrics.today).toBe(15);
    expect(metrics.last7Days).toBe(27);
    expect(metrics.previous7Days).toBe(13);
    expect(metrics.thisMonth).toBe(40);
    expect(metrics.thisYear).toBe(40);
    expect(metrics.dailyAverage7d).toBe(3.9);
    expect(metrics.byCoop[0].coopName).toBe("Norte");
    expect(metrics.byCoop[0].total).toBe(27);
  });

  it("enforces inventory integrity, prevents negative stock, and blocks duplicate movements", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueEggRepository(store);

    const col = await repo.createCollection({
      coopId: "coop-1",
      collectedAt: "2026-12-10",
      quantity: 12,
      brokenCount: 2, // 10 net available
    });

    let stock = await repo.getStockSummary(false);
    expect(stock.collectedGross).toBe(12);
    expect(stock.collectedNet).toBe(10);
    expect(stock.available).toBe(10);
    expect(stock.broken).toBe(2);

    await repo.recordMovement({
      movementType: "sale",
      quantity: 6,
      occurredAt: "2026-12-10",
      referenceType: "sale",
      referenceId: "sale-1",
    });

    // Duplicate movement with same referenceType + referenceId + movementType
    await expect(
      repo.recordMovement({
        movementType: "sale",
        quantity: 2,
        occurredAt: "2026-12-10",
        referenceType: "sale",
        referenceId: "sale-1",
      })
    ).rejects.toMatchObject({ code: "EGG_DUPLICATE_MOVEMENT" });

    // Exceeds remaining available (4)
    await expect(
      repo.recordMovement({
        movementType: "consumption",
        quantity: 5,
        occurredAt: "2026-12-10",
      })
    ).rejects.toBeInstanceOf(EggValidationError);

    // Deleting collection that would leave negative stock must fail
    await expect(repo.deleteCollection(col.id)).rejects.toMatchObject({
      code: "EGG_INSUFFICIENT_STOCK",
    });

    await repo.recordMovement({
      movementType: "reservation",
      quantity: 4,
      occurredAt: "2026-12-10",
    });

    stock = await repo.getStockSummary(false);
    expect(stock.available).toBe(0);
    expect(stock.sold).toBe(6);
    expect(stock.reserved).toBe(4);
  });

  it("tracks individual hen collections separately when henId is provided", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueEggRepository(store);

    await repo.createCollection({
      coopId: "coop-1",
      henId: "hen-1",
      collectedAt: "2026-12-10",
      quantity: 1,
    });
    await repo.createCollection({
      coopId: "coop-1",
      collectedAt: "2026-12-10",
      quantity: 5,
    });

    const henOnly = await repo.listCollections({
      henId: "hen-1",
      includeDemo: false,
    });
    expect(henOnly.length).toBe(1);
    expect(henOnly[0].quantity).toBe(1);
  });
});
