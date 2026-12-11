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
  FeedValidationError,
  isLowFeedStock,
  KeyValueFeedRepository,
} from "../src/core/database/feedRepository";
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

describe("FLOCK Phase 5: Feed, Water Care & Supplies", () => {
  it("records purchases, creates feed expenses once, and prevents negative stock", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueFeedRepository(store);

    const supply = await repo.createSupply({
      name: "Pienso Ponedoras",
      category: "layer_feed",
      quantity: 25,
      unit: "kg",
      lowStockThreshold: 5,
      initialPurchaseCostCents: 1500, // 60 cents/kg
      supplier: "Cooperativa",
    });

    expect(supply.costPerUnitCents).toBe(60);
    expect(isLowFeedStock(supply)).toBe(false);

    let expenses = await repo.listFeedExpenses();
    expect(expenses.length).toBe(1);
    expect(expenses[0].amountCents).toBe(1500);

    // Additional purchase
    await repo.recordPurchase({
      supplyId: supply.id,
      quantityAdded: 25,
      totalCostCents: 1500,
      occurredAt: "2026-12-10",
    });

    expenses = await repo.listFeedExpenses();
    expect(expenses.length).toBe(2);

    // Consumption exceeding stock (50) must fail
    await expect(
      repo.recordConsumption({
        supplyId: supply.id,
        coopId: "coop-1",
        quantityUsed: 60,
        loggedAt: "2026-12-10",
      })
    ).rejects.toBeInstanceOf(FeedValidationError);

    // Valid consumption of 46 kg -> leaves 4 kg (below threshold 5)
    const log = await repo.recordConsumption({
      supplyId: supply.id,
      groupId: "group-1",
      quantityUsed: 46,
      loggedAt: "2026-12-10",
    });
    expect(log.estimatedCostCents).toBe(46 * 60);

    const after = await repo.getSupplyById(supply.id);
    expect(after?.quantity).toBe(4);
    expect(isLowFeedStock(after!)).toBe(true);
  });

  it("supports manual adjustments, water care logs, periodic tasks, and restart persistence", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueFeedRepository(store);

    const mix = await repo.createSupply({
      name: "Mezcla grano",
      category: "mix",
      quantity: 10,
      unit: "kg",
      lowStockThreshold: 2,
    });

    await expect(
      repo.recordAdjustment({
        supplyId: mix.id,
        newQuantity: -1,
        occurredAt: "2026-12-10",
      })
    ).rejects.toMatchObject({ code: "FEED_QUANTITY_INVALID" });

    await repo.recordAdjustment({
      supplyId: mix.id,
      newQuantity: 8,
      occurredAt: "2026-12-10",
      notes: "Conteo físico",
    });

    await repo.createWaterCareLog({
      coopId: "coop-1",
      careType: "drinker_clean",
      loggedAt: "2026-12-10",
      notes: "Agua fresca",
    });

    const rem = await repo.createCareReminder({
      title: "Revisar bebederos",
      category: "cleaning",
      dueAt: "2026-12-11",
      frequency: "daily",
    });
    await repo.toggleCareReminder(rem.id, true);

    // Simulate restart
    const repoAfterRestart = new KeyValueFeedRepository(store);
    expect((await repoAfterRestart.getSupplyById(mix.id))?.quantity).toBe(8);
    expect((await repoAfterRestart.listWaterCareLogs()).length).toBe(1);
    const tasks = await repoAfterRestart.listCareReminders();
    expect(tasks.length).toBe(1);
    expect(tasks[0].isCompleted).toBe(true);
  });
});
