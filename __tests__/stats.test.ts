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

import { computeFlockStats } from "../src/core/analytics/statsEngine";
import type { Coop, EggCollection, Expense, Sale } from "../src/core/models";

describe("FLOCK Phase 7: Statistics & Profitability", () => {
  const refDate = new Date("2026-12-10T12:00:00Z");

  const coops: Coop[] = [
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
  ];

  const collections: EggCollection[] = [
    // Current 7d: 24 + 12 = 36 eggs
    {
      id: "e1",
      coopId: "coop-1",
      collectedAt: "2026-12-10",
      quantity: 24,
      brokenCount: 0,
      dirtyCount: 0,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "e2",
      coopId: "coop-2",
      collectedAt: "2026-12-08",
      quantity: 12,
      brokenCount: 0,
      dirtyCount: 0,
      createdAt: "",
      updatedAt: "",
    },
    // Previous 7d: 18 eggs -> +100% evolution
    {
      id: "e3",
      coopId: "coop-1",
      collectedAt: "2026-12-02",
      quantity: 18,
      brokenCount: 0,
      dirtyCount: 0,
      createdAt: "",
      updatedAt: "",
    },
  ];

  const sales: Sale[] = [
    {
      id: "s1",
      buyerId: "b1",
      soldAt: "2026-12-10",
      eggQuantity: 24,
      unitPackSize: 12,
      unitPackPriceCents: 300, // 3.00 EUR / dozen
      totalCents: 600,
      paidCents: 450,
      paymentStatus: "partial",
      createdAt: "",
      updatedAt: "",
    },
  ];

  const expenses: Expense[] = [
    {
      id: "ex1",
      category: "feed",
      coopId: "coop-1",
      title: "Pienso",
      amountCents: 240,
      incurredAt: "2026-12-09",
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "ex2",
      category: "equipment",
      title: "Bebedero",
      amountCents: 120,
      incurredAt: "2026-12-09",
      createdAt: "",
      updatedAt: "",
    },
  ];

  it("computes production, period comparison, and never invents individual hen attribution", () => {
    const res = computeFlockStats(
      {
        collections,
        sales,
        expenses,
        coops,
        groups: [],
        hens: [],
        buyers: [{ id: "b1", name: "Cliente A", createdAt: "", updatedAt: "" }],
      },
      { period: "7d", coopId: "all", groupId: "all" },
      refDate
    );

    expect(res.eggsInPeriod).toBe(36);
    expect(res.eggsComparison.previous).toBe(18);
    expect(res.eggsComparison.deltaPercent).toBe(100);
    expect(res.dailyAverage).toBe(5.1);
    expect(res.byCoop.length).toBe(2);
    expect(res.byHen.length).toBe(0);
  });

  it("computes economy and profitability metrics accurately", () => {
    const res = computeFlockStats(
      {
        collections,
        sales,
        expenses,
        coops,
        groups: [],
        hens: [],
        buyers: [{ id: "b1", name: "Cliente A", createdAt: "", updatedAt: "" }],
      },
      { period: "7d", coopId: "all", groupId: "all" },
      refDate
    );

    expect(res.collectedIncomeCents).toBe(450);
    expect(res.totalExpensesCents).toBe(360);
    expect(res.netProfitCents).toBe(90);
    expect(res.pendingReceivablesCents).toBe(150);
    expect(res.feedExpensesCents).toBe(240);

    // 360 cents / 36 eggs = 10 cents/egg = 120 cents/dozen
    expect(res.costPerEggCents).toBe(10);
    expect(res.costPerDozenCents).toBe(120);
    // 600 cents / 24 eggs * 12 = 300 cents/dozen
    expect(res.avgIncomePerDozenCents).toBe(300);
    // 300 - 120 = 180 cents/dozen margin
    expect(res.marginPerDozenCents).toBe(180);

    // Coop 1 has 24 eggs and 240 cents direct expense -> 120 cents/dozen
    const coop1 = res.coopProfitability.find((c) => c.coopId === "coop-1");
    expect(coop1?.hasSufficientData).toBe(true);
    expect(coop1?.costPerDozenCents).toBe(120);

    // Coop 2 has 12 eggs and 0 direct expense -> insufficient data
    const coop2 = res.coopProfitability.find((c) => c.coopId === "coop-2");
    expect(coop2?.hasSufficientData).toBe(false);
    expect(coop2?.costPerDozenCents).toBeNull();
  });

  it("returns null profitability ratios when there are no eggs or sales", () => {
    const res = computeFlockStats(
      {
        collections: [],
        sales: [],
        expenses: [],
        coops: [],
        groups: [],
        hens: [],
        buyers: [],
      },
      { period: "30d", coopId: "all", groupId: "all" },
      refDate
    );

    expect(res.costPerEggCents).toBeNull();
    expect(res.costPerDozenCents).toBeNull();
    expect(res.avgIncomePerDozenCents).toBeNull();
    expect(res.marginPerDozenCents).toBeNull();
  });
});
