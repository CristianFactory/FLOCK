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
  calculateEggTotalCents,
  computeBuyerSummaries,
  computeEconomySummary,
  EconomyValidationError,
  KeyValueEconomyRepository,
} from "../src/core/database/economyRepository";
import { KeyValueEggRepository } from "../src/core/database/eggRepository";
import { KeyValueFeedRepository } from "../src/core/database/feedRepository";
import type { KeyValueStore } from "../src/core/database/flockRepository";
import { DEFAULT_EGG_PRICING } from "../src/core/models";

class InMemoryStore implements KeyValueStore {
  private map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
}

describe("FLOCK Phase 6: Economy, Sales, Orders, Debts & Expenses", () => {
  it("calculates dozen pricing, deducts egg stock on sale, and restores stock on cancel", async () => {
    const store = new InMemoryStore();
    const eggRepo = new KeyValueEggRepository(store);
    const econRepo = new KeyValueEconomyRepository(store);

    expect(calculateEggTotalCents(12, 12, 250)).toBe(250);
    expect(calculateEggTotalCents(24, 12, 250)).toBe(500);

    await eggRepo.createCollection({
      coopId: "coop-1",
      collectedAt: "2026-12-10",
      quantity: 24,
    });

    // Selling more than available (24) must fail
    await expect(
      econRepo.createSale(
        {
          soldAt: "2026-12-10",
          eggQuantity: 30,
          unitPackSize: 12,
          unitPackPriceCents: 250,
        },
        eggRepo
      )
    ).rejects.toMatchObject({ code: "ECON_INSUFFICIENT_EGG_STOCK" });

    const sale = await econRepo.createSale(
      {
        soldAt: "2026-12-10",
        eggQuantity: 12,
        unitPackSize: 12,
        unitPackPriceCents: 250,
        initialPaidCents: 250,
        paymentMethod: "cash",
      },
      eggRepo
    );

    let stock = await eggRepo.getStockSummary(false);
    expect(stock.available).toBe(12);
    expect(stock.sold).toBe(12);

    // Cancel sale -> restores inventory to 24
    await econRepo.cancelSale(sale.id, eggRepo);
    stock = await eggRepo.getStockSummary(false);
    expect(stock.available).toBe(24);
    expect(stock.sold).toBe(0);
  });

  it("reserves stock for orders and converts to sale on delivery without double deduction", async () => {
    const store = new InMemoryStore();
    const eggRepo = new KeyValueEggRepository(store);
    const econRepo = new KeyValueEconomyRepository(store);

    await eggRepo.createCollection({
      coopId: "coop-1",
      collectedAt: "2026-12-10",
      quantity: 30,
    });

    const buyer = await econRepo.createBuyer({ name: "Panadería Norte" });

    const order = await econRepo.createOrder(
      {
        buyerId: buyer.id,
        orderDate: "2026-12-10",
        dueDate: "2026-12-12",
        eggQuantity: 18,
        agreedTotalCents: 375,
      },
      eggRepo
    );

    let stock = await eggRepo.getStockSummary(false);
    expect(stock.available).toBe(12);
    expect(stock.reserved).toBe(18);
    expect(stock.sold).toBe(0);

    // Cannot reserve another 15 when only 12 available
    await expect(
      econRepo.createOrder(
        {
          buyerId: buyer.id,
          orderDate: "2026-12-10",
          eggQuantity: 15,
          agreedTotalCents: 300,
        },
        eggRepo
      )
    ).rejects.toBeInstanceOf(EconomyValidationError);

    // Deliver order -> reservation becomes sale, available stays 12, reserved becomes 0, sold becomes 18
    await econRepo.updateOrderStatus(order.id, "delivered", eggRepo, {
      paidCents: 200,
      method: "transfer",
    });

    stock = await eggRepo.getStockSummary(false);
    expect(stock.available).toBe(12);
    expect(stock.reserved).toBe(0);
    expect(stock.sold).toBe(18);
  });

  it("tracks partial payments, buyer debts, expenses without duplication, and net profit", async () => {
    const store = new InMemoryStore();
    const eggRepo = new KeyValueEggRepository(store);
    const feedRepo = new KeyValueFeedRepository(store);
    const econRepo = new KeyValueEconomyRepository(store);

    await eggRepo.createCollection({
      coopId: "coop-1",
      collectedAt: "2026-12-10",
      quantity: 36,
    });

    const buyer = await econRepo.createBuyer({ name: "Restaurante Sol" });

    const sale = await econRepo.createSale(
      {
        buyerId: buyer.id,
        soldAt: "2026-12-10",
        eggQuantity: 24,
        unitPackSize: 12,
        unitPackPriceCents: 250,
        initialPaidCents: 200, // 500 total, 300 pending
      },
      eggRepo
    );

    // Overpayment must fail
    await expect(
      econRepo.recordPayment({
        saleId: sale.id,
        amountCents: 400,
        paidAt: "2026-12-10",
        method: "cash",
      })
    ).rejects.toMatchObject({ code: "ECON_PAYMENT_EXCEEDS_DEBT" });

    const p2 = await econRepo.recordPayment({
      saleId: sale.id,
      amountCents: 150,
      paidAt: "2026-12-10",
      method: "bizum",
    });

    let buyerSummaries = computeBuyerSummaries(
      await econRepo.listBuyers(),
      await econRepo.listSales()
    );
    expect(buyerSummaries[0].totalPurchasedCents).toBe(500);
    expect(buyerSummaries[0].totalOwedCents).toBe(150);

    // Delete p2 -> debt goes back to 300
    await econRepo.deletePayment(p2.id);
    buyerSummaries = computeBuyerSummaries(
      await econRepo.listBuyers(),
      await econRepo.listSales()
    );
    expect(buyerSummaries[0].totalOwedCents).toBe(300);

    // Feed purchase creates 1 expense, manual expense creates 1 expense -> total 2 expenses, no duplicates
    await feedRepo.createSupply({
      name: "Pienso",
      category: "layer_feed",
      quantity: 25,
      unit: "kg",
      initialPurchaseCostCents: 100,
    });
    await econRepo.createExpense({
      category: "equipment",
      title: "Bebedero",
      amountCents: 50,
      incurredAt: "2026-12-10",
    });

    const allExpenses = await econRepo.listExpenses();
    expect(allExpenses.length).toBe(2);

    const stock = await eggRepo.getStockSummary(false);
    const summary = computeEconomySummary(
      await econRepo.listSales(),
      allExpenses,
      await econRepo.listOrders(),
      stock.available,
      DEFAULT_EGG_PRICING
    );

    expect(summary.totalSalesCollectedCents).toBe(200);
    expect(summary.totalExpensesCents).toBe(150);
    expect(summary.netProfitCents).toBe(50);
    expect(summary.pendingReceivablesCents).toBe(300);
    expect(summary.totalEggsSold).toBe(24);
    expect(summary.availableEggs).toBe(12);
    expect(summary.estimatedStockValueCents).toBe(250);
  });
});
