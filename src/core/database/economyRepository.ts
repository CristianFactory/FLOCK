import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import type {
  Buyer,
  DebtSummary,
  EconomySummary,
  EggPricingConfig,
  EntityId,
  Expense,
  ExpenseCategory,
  Order,
  OrderStatus,
  Payment,
  PaymentMethod,
  PaymentStatus,
  Sale,
} from "../models";
import type { DatabaseDriver } from "./driver";
import { eggRepository, EggValidationError, type EggRepository } from "./eggRepository";
import type { KeyValueStore } from "./flockRepository";
import { runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";

export interface CreateBuyerInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  addressNote?: string | null;
  preferredPackSize?: number | null;
  notes?: string | null;
}

export interface CreateSaleInput {
  buyerId?: EntityId | null;
  orderId?: EntityId | null;
  soldAt: string;
  eggQuantity: number;
  unitPackSize: number;
  unitPackPriceCents: number;
  totalCents?: number;
  initialPaidCents?: number;
  paymentMethod?: PaymentMethod;
  notes?: string | null;
}

export interface CreateOrderInput {
  buyerId?: EntityId | null;
  buyerNameNote?: string | null;
  orderDate: string;
  dueDate?: string | null;
  eggQuantity: number;
  agreedTotalCents: number;
  notes?: string | null;
}

export interface RecordPaymentInput {
  saleId: EntityId;
  amountCents: number;
  paidAt: string;
  method: PaymentMethod;
  notes?: string | null;
}

export interface CreateExpenseInput {
  category: ExpenseCategory;
  customCategory?: string | null;
  coopId?: EntityId | null;
  title: string;
  amountCents: number;
  incurredAt: string;
  supplier?: string | null;
  notes?: string | null;
}

export class EconomyValidationError extends Error {
  public readonly code:
    | "ECON_BUYER_NAME_REQUIRED"
    | "ECON_QUANTITY_INVALID"
    | "ECON_AMOUNT_INVALID"
    | "ECON_DATE_REQUIRED"
    | "ECON_INSUFFICIENT_EGG_STOCK"
    | "ECON_PAYMENT_EXCEEDS_DEBT"
    | "ECON_SALE_CANCELLED"
    | "ECON_EXPENSE_TITLE_REQUIRED"
    | "ECON_ORDER_FINALIZED"
    | "NOT_FOUND";

  constructor(code: EconomyValidationError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export function calculateEggTotalCents(
  eggQuantity: number,
  unitPackSize: number,
  unitPackPriceCents: number
): number {
  if (eggQuantity <= 0 || unitPackSize <= 0 || unitPackPriceCents < 0) {
    return 0;
  }
  return Math.round((eggQuantity / unitPackSize) * unitPackPriceCents);
}

export function resolvePaymentStatus(
  paidCents: number,
  totalCents: number
): PaymentStatus {
  if (paidCents >= totalCents) return "paid";
  if (paidCents > 0) return "partial";
  return "pending";
}

export function computeBuyerSummaries(
  buyers: Buyer[],
  sales: Sale[]
): DebtSummary[] {
  const activeSales = sales.filter((s) => !s.deletedAt && !s.isCancelled);
  return buyers
    .filter((b) => !b.deletedAt)
    .map((buyer) => {
      const buyerSales = activeSales.filter((s) => s.buyerId === buyer.id);
      const totalPurchasedCents = buyerSales.reduce((acc, s) => acc + s.totalCents, 0);
      const totalOwedCents = buyerSales.reduce(
        (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
        0
      );
      const unpaidSalesCount = buyerSales.filter(
        (s) => s.totalCents - s.paidCents > 0
      ).length;
      return {
        buyerId: buyer.id,
        buyerName: buyer.name,
        totalPurchasedCents,
        totalOwedCents,
        unpaidSalesCount,
      };
    });
}

export function computeEconomySummary(
  sales: Sale[],
  expenses: Expense[],
  orders: Order[],
  availableEggs: number,
  pricing: EggPricingConfig
): EconomySummary {
  const activeSales = sales.filter((s) => !s.deletedAt && !s.isCancelled);
  const activeExpenses = expenses.filter((e) => !e.deletedAt);
  const pendingOrders = orders.filter(
    (o) => !o.deletedAt && (o.status === "pending" || o.status === "prepared")
  );

  const totalSalesCollectedCents = activeSales.reduce((acc, s) => acc + s.paidCents, 0);
  const totalSalesBilledCents = activeSales.reduce((acc, s) => acc + s.totalCents, 0);
  const totalExpensesCents = activeExpenses.reduce((acc, e) => acc + e.amountCents, 0);
  const pendingReceivablesCents = activeSales.reduce(
    (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
    0
  );
  const totalEggsSold = activeSales.reduce((acc, s) => acc + s.eggQuantity, 0);
  const estimatedStockValueCents = calculateEggTotalCents(
    availableEggs,
    pricing.packSize,
    pricing.packPriceCents
  );

  return {
    totalSalesCollectedCents,
    totalSalesBilledCents,
    totalExpensesCents,
    netProfitCents: totalSalesCollectedCents - totalExpensesCents,
    pendingReceivablesCents,
    pendingOrdersCount: pendingOrders.length,
    totalEggsSold,
    availableEggs,
    estimatedStockValueCents,
  };
}

export interface EconomyRepository {
  listBuyers(): Promise<Buyer[]>;
  createBuyer(input: CreateBuyerInput): Promise<Buyer>;
  updateBuyer(id: EntityId, input: Partial<CreateBuyerInput>): Promise<Buyer>;
  deleteBuyer(id: EntityId): Promise<void>;

  listSales(): Promise<Sale[]>;
  createSale(input: CreateSaleInput, eggs?: EggRepository): Promise<Sale>;
  cancelSale(saleId: EntityId, eggs?: EggRepository): Promise<void>;

  listOrders(): Promise<Order[]>;
  createOrder(input: CreateOrderInput, eggs?: EggRepository): Promise<Order>;
  updateOrderStatus(
    orderId: EntityId,
    nextStatus: OrderStatus,
    eggs?: EggRepository,
    deliveryPayment?: { paidCents: number; method: PaymentMethod }
  ): Promise<Order>;

  listPayments(saleId?: EntityId): Promise<Payment[]>;
  recordPayment(input: RecordPaymentInput): Promise<Payment>;
  deletePayment(paymentId: EntityId): Promise<void>;

  listExpenses(): Promise<Expense[]>;
  createExpense(input: CreateExpenseInput): Promise<Expense>;
  deleteExpense(id: EntityId): Promise<void>;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export class SqliteEconomyRepository implements EconomyRepository {
  private driver: DatabaseDriver | null = null;

  constructor(driver?: DatabaseDriver) {
    if (driver) this.driver = driver;
  }

  private async ensureDriver(): Promise<DatabaseDriver> {
    if (!this.driver) {
      this.driver = await ExpoSqliteDriver.open("flock.db");
      await runMigrations(this.driver);
    }
    return this.driver;
  }

  async listBuyers(): Promise<Buyer[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM buyers WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY name ASC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      phone: r.phone ? String(r.phone) : null,
      email: r.email ? String(r.email) : null,
      addressNote: r.address_note ? String(r.address_note) : null,
      preferredPackSize:
        r.preferred_pack_size !== null && r.preferred_pack_size !== undefined
          ? Number(r.preferred_pack_size)
          : null,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async createBuyer(input: CreateBuyerInput): Promise<Buyer> {
    const name = input.name.trim();
    if (!name) throw new EconomyValidationError("ECON_BUYER_NAME_REQUIRED");
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const buyer: Buyer = {
      id: generateId("buy"),
      name,
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      addressNote: input.addressNote?.trim() || null,
      preferredPackSize: input.preferredPackSize ?? null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await driver.runAsync(
      `INSERT INTO buyers (id, name, phone, email, address_note, preferred_pack_size, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        buyer.id,
        buyer.name,
        buyer.phone ?? null,
        buyer.email ?? null,
        buyer.addressNote ?? null,
        buyer.preferredPackSize ?? null,
        buyer.notes ?? null,
        buyer.createdAt,
        buyer.updatedAt,
      ]
    );
    return buyer;
  }

  async updateBuyer(id: EntityId, input: Partial<CreateBuyerInput>): Promise<Buyer> {
    const buyers = await this.listBuyers();
    const current = buyers.find((b) => b.id === id);
    if (!current) throw new EconomyValidationError("NOT_FOUND");
    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new EconomyValidationError("ECON_BUYER_NAME_REQUIRED");

    const updated: Buyer = {
      ...current,
      name,
      phone: input.phone !== undefined ? input.phone?.trim() || null : current.phone,
      email: input.email !== undefined ? input.email?.trim() || null : current.email,
      addressNote:
        input.addressNote !== undefined
          ? input.addressNote?.trim() || null
          : current.addressNote,
      preferredPackSize:
        input.preferredPackSize !== undefined
          ? input.preferredPackSize
          : current.preferredPackSize,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };
    const driver = await this.ensureDriver();
    await driver.runAsync(
      `UPDATE buyers SET name = ?, phone = ?, email = ?, address_note = ?, preferred_pack_size = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        updated.name,
        updated.phone ?? null,
        updated.email ?? null,
        updated.addressNote ?? null,
        updated.preferredPackSize ?? null,
        updated.notes ?? null,
        updated.updatedAt,
        id,
      ]
    );
    return updated;
  }

  async deleteBuyer(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE buyers SET deleted_at = ?, updated_at = ? WHERE id = ?",
      [now, now, id]
    );
  }

  private mapSale(r: Record<string, unknown>): Sale {
    return {
      id: String(r.id),
      buyerId: r.buyer_id ? String(r.buyer_id) : null,
      orderId: r.order_id ? String(r.order_id) : null,
      soldAt: String(r.sold_at),
      eggQuantity: Number(r.egg_quantity),
      unitPackSize: Number(r.unit_pack_size),
      unitPackPriceCents: Number(r.unit_pack_price_cents),
      totalCents: Number(r.total_cents),
      paidCents: Number(r.paid_cents),
      paymentStatus: String(r.payment_status) as PaymentStatus,
      isCancelled: Number(r.is_cancelled ?? 0) === 1,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    };
  }

  async listSales(): Promise<Sale[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM sales WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY sold_at DESC, created_at DESC"
    );
    return rows.map((r) => this.mapSale(r));
  }

  async createSale(
    input: CreateSaleInput,
    eggs: EggRepository = eggRepository
  ): Promise<Sale> {
    const qty = Math.floor(input.eggQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const soldAt = input.soldAt.trim();
    if (!soldAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const packSize = Math.max(1, Math.floor(input.unitPackSize));
    const packPriceCents = Math.max(0, Math.round(input.unitPackPriceCents));
    const totalCents =
      input.totalCents !== undefined
        ? Math.max(0, Math.round(input.totalCents))
        : calculateEggTotalCents(qty, packSize, packPriceCents);
    const paidCents = Math.max(0, Math.round(input.initialPaidCents ?? 0));
    if (paidCents > totalCents) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const saleId = generateId("sale");
    try {
      await eggs.recordMovement({
        movementType: "sale",
        quantity: qty,
        occurredAt: soldAt,
        referenceType: "sale",
        referenceId: saleId,
        notes: input.notes ?? null,
      });
    } catch (err) {
      if (err instanceof EggValidationError && err.code === "EGG_INSUFFICIENT_STOCK") {
        throw new EconomyValidationError("ECON_INSUFFICIENT_EGG_STOCK");
      }
      throw err;
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const sale: Sale = {
      id: saleId,
      buyerId: input.buyerId ?? null,
      orderId: input.orderId ?? null,
      soldAt,
      eggQuantity: qty,
      unitPackSize: packSize,
      unitPackPriceCents: packPriceCents,
      totalCents,
      paidCents,
      paymentStatus: resolvePaymentStatus(paidCents, totalCents),
      isCancelled: false,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO sales
         (id, buyer_id, order_id, sold_at, egg_quantity, unit_pack_size, unit_pack_price_cents, total_cents, paid_cents, payment_status, is_cancelled, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        [
          sale.id,
          sale.buyerId ?? null,
          sale.orderId ?? null,
          sale.soldAt,
          sale.eggQuantity,
          sale.unitPackSize,
          sale.unitPackPriceCents,
          sale.totalCents,
          sale.paidCents,
          sale.paymentStatus,
          sale.notes ?? null,
          sale.createdAt,
          sale.updatedAt,
        ]
      );
      if (paidCents > 0) {
        await driver.runAsync(
          `INSERT INTO payments (id, buyer_id, sale_id, order_id, amount_cents, paid_at, method, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            generateId("pay"),
            sale.buyerId ?? null,
            sale.id,
            sale.orderId ?? null,
            paidCents,
            soldAt,
            input.paymentMethod ?? "cash",
            sale.notes ?? null,
            now,
            now,
          ]
        );
      }
    });

    return sale;
  }

  async cancelSale(
    saleId: EntityId,
    eggs: EggRepository = eggRepository
  ): Promise<void> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM sales WHERE id = ? AND deleted_at IS NULL",
      [saleId]
    );
    if (!row) return;
    const sale = this.mapSale(row);
    if (sale.isCancelled) return;

    const movements = await eggs.listMovements(false);
    const linked = movements.find(
      (m) => m.referenceType === "sale" && m.referenceId === saleId
    );
    if (linked) {
      await eggs.deleteMovement(linked.id);
    }

    const now = new Date().toISOString();
    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE sales SET is_cancelled = 1, paid_cents = 0, payment_status = 'pending', updated_at = ? WHERE id = ?",
        [now, saleId]
      );
      await driver.runAsync(
        "UPDATE payments SET deleted_at = ?, updated_at = ? WHERE sale_id = ?",
        [now, now, saleId]
      );
    });
  }

  async listOrders(): Promise<Order[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM orders WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY order_date DESC, created_at DESC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      buyerId: String(r.buyer_id),
      buyerNameNote: r.buyer_name_note ? String(r.buyer_name_note) : null,
      orderDate: String(r.order_date),
      dueDate: r.due_date ? String(r.due_date) : null,
      eggQuantity: Number(r.egg_quantity),
      agreedTotalCents: Number(r.agreed_total_cents),
      status: String(r.status) as OrderStatus,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async createOrder(
    input: CreateOrderInput,
    eggs: EggRepository = eggRepository
  ): Promise<Order> {
    const qty = Math.floor(input.eggQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const orderDate = input.orderDate.trim();
    if (!orderDate) throw new EconomyValidationError("ECON_DATE_REQUIRED");
    const total = Math.max(0, Math.round(input.agreedTotalCents));

    const orderId = generateId("ord");
    try {
      await eggs.recordMovement({
        movementType: "reservation",
        quantity: qty,
        occurredAt: orderDate,
        referenceType: "order",
        referenceId: orderId,
        notes: input.notes ?? null,
      });
    } catch (err) {
      if (err instanceof EggValidationError && err.code === "EGG_INSUFFICIENT_STOCK") {
        throw new EconomyValidationError("ECON_INSUFFICIENT_EGG_STOCK");
      }
      throw err;
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const order: Order = {
      id: orderId,
      buyerId: input.buyerId || "occasional",
      buyerNameNote: input.buyerNameNote?.trim() || null,
      orderDate,
      dueDate: input.dueDate?.trim() || null,
      eggQuantity: qty,
      agreedTotalCents: total,
      status: "pending",
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    // Ensure foreign key or nullable buyer_id if occasional
    const buyerIdForDb = input.buyerId ? input.buyerId : order.buyerId;
    if (!input.buyerId) {
      await driver.runAsync(
        `INSERT OR IGNORE INTO buyers (id, name, created_at, updated_at)
         VALUES ('occasional', 'Cliente ocasional', ?, ?)`,
        [now, now]
      );
    }

    await driver.runAsync(
      `INSERT INTO orders
       (id, buyer_id, buyer_name_note, order_date, due_date, egg_quantity, agreed_total_cents, status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [
        order.id,
        buyerIdForDb,
        order.buyerNameNote ?? null,
        order.orderDate,
        order.dueDate ?? null,
        order.eggQuantity,
        order.agreedTotalCents,
        order.notes ?? null,
        order.createdAt,
        order.updatedAt,
      ]
    );

    return order;
  }

  async updateOrderStatus(
    orderId: EntityId,
    nextStatus: OrderStatus,
    eggs: EggRepository = eggRepository,
    deliveryPayment?: { paidCents: number; method: PaymentMethod }
  ): Promise<Order> {
    const orders = await this.listOrders();
    const current = orders.find((o) => o.id === orderId);
    if (!current) throw new EconomyValidationError("NOT_FOUND");
    if (current.status === "delivered" || current.status === "cancelled") {
      throw new EconomyValidationError("ECON_ORDER_FINALIZED");
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();

    if (nextStatus === "cancelled" || nextStatus === "delivered") {
      const movements = await eggs.listMovements(false);
      const reservation = movements.find(
        (m) =>
          m.referenceType === "order" &&
          m.referenceId === orderId &&
          m.movementType === "reservation"
      );
      if (reservation) {
        await eggs.deleteMovement(reservation.id);
      }
    }

    if (nextStatus === "delivered") {
      await this.createSale(
        {
          buyerId: current.buyerId === "occasional" ? null : current.buyerId,
          orderId: current.id,
          soldAt: now.slice(0, 10),
          eggQuantity: current.eggQuantity,
          unitPackSize: current.eggQuantity,
          unitPackPriceCents: current.agreedTotalCents,
          totalCents: current.agreedTotalCents,
          initialPaidCents: deliveryPayment?.paidCents ?? 0,
          paymentMethod: deliveryPayment?.method ?? "cash",
          notes: current.notes ?? current.buyerNameNote ?? null,
        },
        eggs
      );
    }

    await driver.runAsync(
      "UPDATE orders SET status = ?, updated_at = ? WHERE id = ?",
      [nextStatus, now, orderId]
    );

    return { ...current, status: nextStatus, updatedAt: now };
  }

  async listPayments(saleId?: EntityId): Promise<Payment[]> {
    const driver = await this.ensureDriver();
    const sql = saleId
      ? "SELECT * FROM payments WHERE deleted_at IS NULL AND sale_id = ? ORDER BY paid_at DESC, created_at DESC"
      : "SELECT * FROM payments WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY paid_at DESC, created_at DESC";
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      sql,
      saleId ? [saleId] : []
    );
    return rows.map((r) => ({
      id: String(r.id),
      buyerId: r.buyer_id ? String(r.buyer_id) : null,
      saleId: r.sale_id ? String(r.sale_id) : null,
      orderId: r.order_id ? String(r.order_id) : null,
      amountCents: Number(r.amount_cents),
      paidAt: String(r.paid_at),
      method: String(r.method) as PaymentMethod,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async recordPayment(input: RecordPaymentInput): Promise<Payment> {
    const amountCents = Math.round(input.amountCents);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const paidAt = input.paidAt.trim();
    if (!paidAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const sales = await this.listSales();
    const sale = sales.find((s) => s.id === input.saleId);
    if (!sale) throw new EconomyValidationError("NOT_FOUND");
    if (sale.isCancelled) throw new EconomyValidationError("ECON_SALE_CANCELLED");

    const remaining = Math.max(0, sale.totalCents - sale.paidCents);
    if (amountCents > remaining) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const payment: Payment = {
      id: generateId("pay"),
      buyerId: sale.buyerId ?? null,
      saleId: sale.id,
      orderId: sale.orderId ?? null,
      amountCents,
      paidAt,
      method: input.method,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const nextPaid = sale.paidCents + amountCents;
    const nextStatus = resolvePaymentStatus(nextPaid, sale.totalCents);

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO payments (id, buyer_id, sale_id, order_id, amount_cents, paid_at, method, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          payment.id,
          payment.buyerId ?? null,
          payment.saleId ?? null,
          payment.orderId ?? null,
          payment.amountCents,
          payment.paidAt,
          payment.method,
          payment.notes ?? null,
          payment.createdAt,
          payment.updatedAt,
        ]
      );
      await driver.runAsync(
        "UPDATE sales SET paid_cents = ?, payment_status = ?, updated_at = ? WHERE id = ?",
        [nextPaid, nextStatus, now, sale.id]
      );
    });

    return payment;
  }

  async deletePayment(paymentId: EntityId): Promise<void> {
    const payments = await this.listPayments();
    const payment = payments.find((p) => p.id === paymentId);
    if (!payment || !payment.saleId) return;

    const sales = await this.listSales();
    const sale = sales.find((s) => s.id === payment.saleId);
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE payments SET deleted_at = ?, updated_at = ? WHERE id = ?",
        [now, now, paymentId]
      );
      if (sale) {
        const nextPaid = Math.max(0, sale.paidCents - payment.amountCents);
        const nextStatus = resolvePaymentStatus(nextPaid, sale.totalCents);
        await driver.runAsync(
          "UPDATE sales SET paid_cents = ?, payment_status = ?, updated_at = ? WHERE id = ?",
          [nextPaid, nextStatus, now, sale.id]
        );
      }
    });
  }

  async listExpenses(): Promise<Expense[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM expenses WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY incurred_at DESC, created_at DESC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      category: String(r.category) as ExpenseCategory,
      customCategory: r.custom_category ? String(r.custom_category) : null,
      coopId: r.coop_id ? String(r.coop_id) : null,
      title: String(r.title),
      amountCents: Number(r.amount_cents),
      incurredAt: String(r.incurred_at),
      supplier: r.supplier ? String(r.supplier) : null,
      sourceMovementId: r.source_movement_id ? String(r.source_movement_id) : null,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async createExpense(input: CreateExpenseInput): Promise<Expense> {
    const title = input.title.trim();
    if (!title) throw new EconomyValidationError("ECON_EXPENSE_TITLE_REQUIRED");
    const amountCents = Math.round(input.amountCents);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const incurredAt = input.incurredAt.trim();
    if (!incurredAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const expense: Expense = {
      id: generateId("exp"),
      category: input.category,
      customCategory: input.customCategory?.trim() || null,
      coopId: input.coopId ?? null,
      title,
      amountCents,
      incurredAt,
      supplier: input.supplier?.trim() || null,
      sourceMovementId: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.runAsync(
      `INSERT INTO expenses (id, category, custom_category, coop_id, title, amount_cents, incurred_at, supplier, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        expense.id,
        expense.category,
        expense.customCategory ?? null,
        expense.coopId ?? null,
        expense.title,
        expense.amountCents,
        expense.incurredAt,
        expense.supplier ?? null,
        expense.notes ?? null,
        expense.createdAt,
        expense.updatedAt,
      ]
    );
    return expense;
  }

  async deleteExpense(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE expenses SET deleted_at = ?, updated_at = ? WHERE id = ?",
      [now, now, id]
    );
  }
}

interface StoredEconomyState {
  buyers: Buyer[];
  sales: Sale[];
  orders: Order[];
  payments: Payment[];
  expenses: Expense[];
}

const WEB_ECONOMY_KEY = "flock:economy:v6";
const WEB_FEED_KEY = "flock:feed:v5";

export class KeyValueEconomyRepository implements EconomyRepository {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  private async readState(): Promise<StoredEconomyState> {
    const raw = await this.store.getItem(WEB_ECONOMY_KEY);
    if (!raw) {
      return { buyers: [], sales: [], orders: [], payments: [], expenses: [] };
    }
    try {
      const parsed = JSON.parse(raw) as Partial<StoredEconomyState>;
      return {
        buyers: parsed.buyers ?? [],
        sales: parsed.sales ?? [],
        orders: parsed.orders ?? [],
        payments: parsed.payments ?? [],
        expenses: parsed.expenses ?? [],
      };
    } catch {
      return { buyers: [], sales: [], orders: [], payments: [], expenses: [] };
    }
  }

  private async writeState(state: StoredEconomyState): Promise<void> {
    await this.store.setItem(WEB_ECONOMY_KEY, JSON.stringify(state));
  }

  async listBuyers(): Promise<Buyer[]> {
    const state = await this.readState();
    return state.buyers
      .filter((b) => !b.deletedAt)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async createBuyer(input: CreateBuyerInput): Promise<Buyer> {
    const name = input.name.trim();
    if (!name) throw new EconomyValidationError("ECON_BUYER_NAME_REQUIRED");
    const state = await this.readState();
    const now = new Date().toISOString();
    const buyer: Buyer = {
      id: generateId("buy"),
      name,
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      addressNote: input.addressNote?.trim() || null,
      preferredPackSize: input.preferredPackSize ?? null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.buyers.push(buyer);
    await this.writeState(state);
    return buyer;
  }

  async updateBuyer(id: EntityId, input: Partial<CreateBuyerInput>): Promise<Buyer> {
    const state = await this.readState();
    const idx = state.buyers.findIndex((b) => b.id === id && !b.deletedAt);
    if (idx === -1) throw new EconomyValidationError("NOT_FOUND");
    const current = state.buyers[idx];
    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new EconomyValidationError("ECON_BUYER_NAME_REQUIRED");

    const updated: Buyer = {
      ...current,
      name,
      phone: input.phone !== undefined ? input.phone?.trim() || null : current.phone,
      email: input.email !== undefined ? input.email?.trim() || null : current.email,
      addressNote:
        input.addressNote !== undefined
          ? input.addressNote?.trim() || null
          : current.addressNote,
      preferredPackSize:
        input.preferredPackSize !== undefined
          ? input.preferredPackSize
          : current.preferredPackSize,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };
    state.buyers[idx] = updated;
    await this.writeState(state);
    return updated;
  }

  async deleteBuyer(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.buyers.findIndex((b) => b.id === id && !b.deletedAt);
    if (idx === -1) return;
    const now = new Date().toISOString();
    state.buyers[idx] = { ...state.buyers[idx], deletedAt: now, updatedAt: now };
    await this.writeState(state);
  }

  async listSales(): Promise<Sale[]> {
    const state = await this.readState();
    return state.sales.filter((s) => !s.deletedAt);
  }

  async createSale(
    input: CreateSaleInput,
    eggs: EggRepository = eggRepository
  ): Promise<Sale> {
    const qty = Math.floor(input.eggQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const soldAt = input.soldAt.trim();
    if (!soldAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const packSize = Math.max(1, Math.floor(input.unitPackSize));
    const packPriceCents = Math.max(0, Math.round(input.unitPackPriceCents));
    const totalCents =
      input.totalCents !== undefined
        ? Math.max(0, Math.round(input.totalCents))
        : calculateEggTotalCents(qty, packSize, packPriceCents);
    const paidCents = Math.max(0, Math.round(input.initialPaidCents ?? 0));
    if (paidCents > totalCents) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const saleId = generateId("sale");
    try {
      await eggs.recordMovement({
        movementType: "sale",
        quantity: qty,
        occurredAt: soldAt,
        referenceType: "sale",
        referenceId: saleId,
        notes: input.notes ?? null,
      });
    } catch (err) {
      if (err instanceof EggValidationError && err.code === "EGG_INSUFFICIENT_STOCK") {
        throw new EconomyValidationError("ECON_INSUFFICIENT_EGG_STOCK");
      }
      throw err;
    }

    const state = await this.readState();
    const now = new Date().toISOString();
    const sale: Sale = {
      id: saleId,
      buyerId: input.buyerId ?? null,
      orderId: input.orderId ?? null,
      soldAt,
      eggQuantity: qty,
      unitPackSize: packSize,
      unitPackPriceCents: packPriceCents,
      totalCents,
      paidCents,
      paymentStatus: resolvePaymentStatus(paidCents, totalCents),
      isCancelled: false,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.sales.unshift(sale);

    if (paidCents > 0) {
      state.payments.unshift({
        id: generateId("pay"),
        buyerId: sale.buyerId ?? null,
        saleId: sale.id,
        orderId: sale.orderId ?? null,
        amountCents: paidCents,
        paidAt: soldAt,
        method: input.paymentMethod ?? "cash",
        notes: sale.notes ?? null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }

    await this.writeState(state);
    return sale;
  }

  async cancelSale(
    saleId: EntityId,
    eggs: EggRepository = eggRepository
  ): Promise<void> {
    const state = await this.readState();
    const idx = state.sales.findIndex((s) => s.id === saleId && !s.deletedAt);
    if (idx === -1 || state.sales[idx].isCancelled) return;

    const movements = await eggs.listMovements(false);
    const linked = movements.find(
      (m) => m.referenceType === "sale" && m.referenceId === saleId
    );
    if (linked) {
      await eggs.deleteMovement(linked.id);
    }

    const now = new Date().toISOString();
    state.sales[idx] = {
      ...state.sales[idx],
      isCancelled: true,
      paidCents: 0,
      paymentStatus: "pending",
      updatedAt: now,
    };
    state.payments = state.payments.map((p) =>
      p.saleId === saleId ? { ...p, deletedAt: now, updatedAt: now } : p
    );
    await this.writeState(state);
  }

  async listOrders(): Promise<Order[]> {
    const state = await this.readState();
    return state.orders.filter((o) => !o.deletedAt);
  }

  async createOrder(
    input: CreateOrderInput,
    eggs: EggRepository = eggRepository
  ): Promise<Order> {
    const qty = Math.floor(input.eggQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const orderDate = input.orderDate.trim();
    if (!orderDate) throw new EconomyValidationError("ECON_DATE_REQUIRED");
    const total = Math.max(0, Math.round(input.agreedTotalCents));

    const orderId = generateId("ord");
    try {
      await eggs.recordMovement({
        movementType: "reservation",
        quantity: qty,
        occurredAt: orderDate,
        referenceType: "order",
        referenceId: orderId,
        notes: input.notes ?? null,
      });
    } catch (err) {
      if (err instanceof EggValidationError && err.code === "EGG_INSUFFICIENT_STOCK") {
        throw new EconomyValidationError("ECON_INSUFFICIENT_EGG_STOCK");
      }
      throw err;
    }

    const state = await this.readState();
    const now = new Date().toISOString();
    const order: Order = {
      id: orderId,
      buyerId: input.buyerId || "occasional",
      buyerNameNote: input.buyerNameNote?.trim() || null,
      orderDate,
      dueDate: input.dueDate?.trim() || null,
      eggQuantity: qty,
      agreedTotalCents: total,
      status: "pending",
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.orders.unshift(order);
    await this.writeState(state);
    return order;
  }

  async updateOrderStatus(
    orderId: EntityId,
    nextStatus: OrderStatus,
    eggs: EggRepository = eggRepository,
    deliveryPayment?: { paidCents: number; method: PaymentMethod }
  ): Promise<Order> {
    const state = await this.readState();
    const idx = state.orders.findIndex((o) => o.id === orderId && !o.deletedAt);
    if (idx === -1) throw new EconomyValidationError("NOT_FOUND");
    const current = state.orders[idx];
    if (current.status === "delivered" || current.status === "cancelled") {
      throw new EconomyValidationError("ECON_ORDER_FINALIZED");
    }

    const now = new Date().toISOString();
    if (nextStatus === "cancelled" || nextStatus === "delivered") {
      const movements = await eggs.listMovements(false);
      const reservation = movements.find(
        (m) =>
          m.referenceType === "order" &&
          m.referenceId === orderId &&
          m.movementType === "reservation"
      );
      if (reservation) {
        await eggs.deleteMovement(reservation.id);
      }
    }

    if (nextStatus === "delivered") {
      await this.createSale(
        {
          buyerId: current.buyerId === "occasional" ? null : current.buyerId,
          orderId: current.id,
          soldAt: now.slice(0, 10),
          eggQuantity: current.eggQuantity,
          unitPackSize: current.eggQuantity,
          unitPackPriceCents: current.agreedTotalCents,
          totalCents: current.agreedTotalCents,
          initialPaidCents: deliveryPayment?.paidCents ?? 0,
          paymentMethod: deliveryPayment?.method ?? "cash",
          notes: current.notes ?? current.buyerNameNote ?? null,
        },
        eggs
      );
    }

    const freshState = await this.readState();
    const freshIdx = freshState.orders.findIndex((o) => o.id === orderId);
    if (freshIdx !== -1) {
      freshState.orders[freshIdx] = {
        ...freshState.orders[freshIdx],
        status: nextStatus,
        updatedAt: now,
      };
      await this.writeState(freshState);
      return freshState.orders[freshIdx];
    }
    return { ...current, status: nextStatus, updatedAt: now };
  }

  async listPayments(saleId?: EntityId): Promise<Payment[]> {
    const state = await this.readState();
    return state.payments.filter(
      (p) => !p.deletedAt && (!saleId || p.saleId === saleId)
    );
  }

  async recordPayment(input: RecordPaymentInput): Promise<Payment> {
    const amountCents = Math.round(input.amountCents);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const paidAt = input.paidAt.trim();
    if (!paidAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const state = await this.readState();
    const saleIdx = state.sales.findIndex((s) => s.id === input.saleId && !s.deletedAt);
    if (saleIdx === -1) throw new EconomyValidationError("NOT_FOUND");
    const sale = state.sales[saleIdx];
    if (sale.isCancelled) throw new EconomyValidationError("ECON_SALE_CANCELLED");

    const remaining = Math.max(0, sale.totalCents - sale.paidCents);
    if (amountCents > remaining) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const now = new Date().toISOString();
    const payment: Payment = {
      id: generateId("pay"),
      buyerId: sale.buyerId ?? null,
      saleId: sale.id,
      orderId: sale.orderId ?? null,
      amountCents,
      paidAt,
      method: input.method,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.payments.unshift(payment);

    const nextPaid = sale.paidCents + amountCents;
    state.sales[saleIdx] = {
      ...sale,
      paidCents: nextPaid,
      paymentStatus: resolvePaymentStatus(nextPaid, sale.totalCents),
      updatedAt: now,
    };
    await this.writeState(state);
    return payment;
  }

  async deletePayment(paymentId: EntityId): Promise<void> {
    const state = await this.readState();
    const pIdx = state.payments.findIndex((p) => p.id === paymentId && !p.deletedAt);
    if (pIdx === -1) return;
    const payment = state.payments[pIdx];
    const now = new Date().toISOString();
    state.payments[pIdx] = { ...payment, deletedAt: now, updatedAt: now };

    if (payment.saleId) {
      const sIdx = state.sales.findIndex((s) => s.id === payment.saleId);
      if (sIdx !== -1) {
        const sale = state.sales[sIdx];
        const nextPaid = Math.max(0, sale.paidCents - payment.amountCents);
        state.sales[sIdx] = {
          ...sale,
          paidCents: nextPaid,
          paymentStatus: resolvePaymentStatus(nextPaid, sale.totalCents),
          updatedAt: now,
        };
      }
    }
    await this.writeState(state);
  }

  async listExpenses(): Promise<Expense[]> {
    const state = await this.readState();
    let feedExpenses: Expense[] = [];
    const feedRaw = await this.store.getItem(WEB_FEED_KEY);
    if (feedRaw) {
      try {
        const parsed = JSON.parse(feedRaw) as { expenses?: Expense[] };
        feedExpenses = (parsed.expenses ?? []).filter((e) => !e.deletedAt);
      } catch {
        feedExpenses = [];
      }
    }
    const manual = state.expenses.filter((e) => !e.deletedAt);
    return [...manual, ...feedExpenses].sort((a, b) =>
      b.incurredAt.localeCompare(a.incurredAt)
    );
  }

  async createExpense(input: CreateExpenseInput): Promise<Expense> {
    const title = input.title.trim();
    if (!title) throw new EconomyValidationError("ECON_EXPENSE_TITLE_REQUIRED");
    const amountCents = Math.round(input.amountCents);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const incurredAt = input.incurredAt.trim();
    if (!incurredAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const state = await this.readState();
    const now = new Date().toISOString();
    const expense: Expense = {
      id: generateId("exp"),
      category: input.category,
      customCategory: input.customCategory?.trim() || null,
      coopId: input.coopId ?? null,
      title,
      amountCents,
      incurredAt,
      supplier: input.supplier?.trim() || null,
      sourceMovementId: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.expenses.unshift(expense);
    await this.writeState(state);
    return expense;
  }

  async deleteExpense(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.expenses.findIndex((e) => e.id === id && !e.deletedAt);
    if (idx === -1) return;
    const now = new Date().toISOString();
    state.expenses[idx] = { ...state.expenses[idx], deletedAt: now, updatedAt: now };
    await this.writeState(state);
  }
}

export const economyRepository: EconomyRepository =
  Platform.OS === "web"
    ? new KeyValueEconomyRepository()
    : new SqliteEconomyRepository();
