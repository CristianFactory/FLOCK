import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import type {
  Coop,
  EggCollection,
  EggInventoryMovement,
  EggMovementReferenceType,
  EggMovementType,
  EggStockSummary,
  EntityId,
  FlockGroup,
  ProductionMetrics,
} from "../models";
import { createDemoDataset } from "./demoSeed";
import type { DatabaseDriver } from "./driver";
import type { KeyValueStore } from "./flockRepository";
import { runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";

export interface CreateCollectionInput {
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  henId?: EntityId | null;
  collectedAt: string;
  collectedTime?: string | null;
  quantity: number;
  brokenCount?: number;
  dirtyCount?: number;
  notes?: string | null;
}

export interface UpdateCollectionInput {
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  henId?: EntityId | null;
  collectedAt?: string;
  collectedTime?: string | null;
  quantity?: number;
  brokenCount?: number;
  dirtyCount?: number;
  notes?: string | null;
}

export interface CreateMovementInput {
  movementType: Exclude<EggMovementType, "collection">;
  quantity: number;
  occurredAt: string;
  referenceType?: EggMovementReferenceType;
  referenceId?: EntityId | null;
  notes?: string | null;
}

export class EggValidationError extends Error {
  public readonly code:
    | "EGG_QUANTITY_INVALID"
    | "EGG_BROKEN_EXCEEDS_QUANTITY"
    | "EGG_DATE_REQUIRED"
    | "EGG_INSUFFICIENT_STOCK"
    | "EGG_DUPLICATE_MOVEMENT"
    | "NOT_FOUND";

  constructor(code: EggValidationError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function isoDateOffset(daysOffset: number, baseDate = new Date()): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export function computeEggStockSummary(
  collections: EggCollection[],
  movements: EggInventoryMovement[]
): EggStockSummary {
  const activeCollections = collections.filter((c) => !c.deletedAt);
  const collectedGross = activeCollections.reduce((acc, c) => acc + c.quantity, 0);
  const collectionBroken = activeCollections.reduce((acc, c) => acc + c.brokenCount, 0);
  const collectedNet = activeCollections.reduce(
    (acc, c) => acc + Math.max(0, c.quantity - c.brokenCount),
    0
  );

  let sold = 0;
  let reserved = 0;
  let consumed = 0;
  let extraBreakage = 0;

  for (const m of movements) {
    if (m.movementType === "sale") sold += m.quantity;
    else if (m.movementType === "reservation") reserved += m.quantity;
    else if (m.movementType === "consumption") consumed += m.quantity;
    else if (m.movementType === "breakage") extraBreakage += m.quantity;
  }

  const available = Math.max(0, collectedNet - sold - reserved - consumed - extraBreakage);

  return {
    collectedGross,
    collectedNet,
    available,
    sold,
    reserved,
    consumed,
    broken: collectionBroken + extraBreakage,
  };
}

export function computeProductionMetrics(
  collections: EggCollection[],
  coops: Coop[],
  groups: FlockGroup[],
  referenceDate = new Date()
): ProductionMetrics {
  const active = collections.filter((c) => !c.deletedAt);
  const today = isoDateOffset(0, referenceDate);
  const start7d = isoDateOffset(-6, referenceDate);
  const prevStart7d = isoDateOffset(-13, referenceDate);
  const prevEnd7d = isoDateOffset(-7, referenceDate);
  const monthPrefix = today.slice(0, 7);
  const yearPrefix = today.slice(0, 4);

  let todayTotal = 0;
  let last7Days = 0;
  let previous7Days = 0;
  let thisMonth = 0;
  let thisYear = 0;

  const dailyMap = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    dailyMap.set(isoDateOffset(-i, referenceDate), 0);
  }

  const coopTotals = new Map<string, number>();
  const groupTotals = new Map<string, number>();

  for (const c of active) {
    if (c.collectedAt === today) todayTotal += c.quantity;
    if (c.collectedAt >= start7d && c.collectedAt <= today) {
      last7Days += c.quantity;
      dailyMap.set(c.collectedAt, (dailyMap.get(c.collectedAt) ?? 0) + c.quantity);
    }
    if (c.collectedAt >= prevStart7d && c.collectedAt <= prevEnd7d) {
      previous7Days += c.quantity;
    }
    if (c.collectedAt.startsWith(monthPrefix)) thisMonth += c.quantity;
    if (c.collectedAt.startsWith(yearPrefix)) thisYear += c.quantity;

    if (c.coopId) {
      coopTotals.set(c.coopId, (coopTotals.get(c.coopId) ?? 0) + c.quantity);
    }
    if (c.groupId) {
      groupTotals.set(c.groupId, (groupTotals.get(c.groupId) ?? 0) + c.quantity);
    }
  }

  const dailyAverage7d = Math.round((last7Days / 7) * 10) / 10;
  const evolutionPercent =
    previous7Days > 0
      ? Math.round(((last7Days - previous7Days) / previous7Days) * 100)
      : last7Days > 0
        ? 100
        : null;

  const dailySeries7d = Array.from(dailyMap.entries()).map(([date, total]) => ({
    date,
    total,
  }));

  const coopNameById = new Map(coops.map((c) => [c.id, c.name]));
  const groupNameById = new Map(groups.map((g) => [g.id, g.name]));

  const byCoop = Array.from(coopTotals.entries())
    .map(([coopId, total]) => ({
      coopId,
      coopName: coopNameById.get(coopId) ?? coopId,
      total,
    }))
    .sort((a, b) => b.total - a.total);

  const byGroup = Array.from(groupTotals.entries())
    .map(([groupId, total]) => ({
      groupId,
      groupName: groupNameById.get(groupId) ?? groupId,
      total,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    today: todayTotal,
    last7Days,
    thisMonth,
    thisYear,
    dailyAverage7d,
    previous7Days,
    evolutionPercent,
    dailySeries7d,
    byCoop,
    byGroup,
  };
}

export interface EggRepository {
  listCollections(options: {
    includeDemo: boolean;
    coopId?: EntityId;
    henId?: EntityId;
    date?: string;
  }): Promise<EggCollection[]>;
  getCollectionById(id: EntityId): Promise<EggCollection | null>;
  createCollection(input: CreateCollectionInput): Promise<EggCollection>;
  updateCollection(id: EntityId, input: UpdateCollectionInput): Promise<EggCollection>;
  deleteCollection(id: EntityId): Promise<void>;

  listMovements(includeDemo: boolean): Promise<EggInventoryMovement[]>;
  recordMovement(input: CreateMovementInput): Promise<EggInventoryMovement>;
  deleteMovement(id: EntityId): Promise<void>;
  getStockSummary(includeDemo: boolean): Promise<EggStockSummary>;
}

function validateCollectionNumbers(quantity: number, brokenCount: number, dirtyCount: number) {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new EggValidationError("EGG_QUANTITY_INVALID");
  }
  if (
    !Number.isFinite(brokenCount) ||
    brokenCount < 0 ||
    brokenCount > quantity ||
    !Number.isFinite(dirtyCount) ||
    dirtyCount < 0
  ) {
    throw new EggValidationError("EGG_BROKEN_EXCEEDS_QUANTITY");
  }
}

export class SqliteEggRepository implements EggRepository {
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

  private mapCollection(row: Record<string, unknown>): EggCollection {
    return {
      id: String(row.id),
      coopId: row.coop_id ? String(row.coop_id) : null,
      groupId: row.group_id ? String(row.group_id) : null,
      henId: row.hen_id ? String(row.hen_id) : null,
      collectedAt: String(row.collected_at),
      collectedTime: row.collected_time ? String(row.collected_time) : null,
      quantity: Number(row.quantity),
      brokenCount: Number(row.broken_count),
      dirtyCount: Number(row.dirty_count),
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    };
  }

  async listCollections(options: {
    includeDemo: boolean;
    coopId?: EntityId;
    henId?: EntityId;
    date?: string;
  }): Promise<EggCollection[]> {
    const driver = await this.ensureDriver();
    const conditions = ["deleted_at IS NULL"];
    const params: string[] = [];
    if (!options.includeDemo) {
      conditions.push("id NOT LIKE 'demo-%'");
    }
    if (options.coopId) {
      conditions.push("coop_id = ?");
      params.push(options.coopId);
    }
    if (options.henId) {
      conditions.push("hen_id = ?");
      params.push(options.henId);
    }
    if (options.date) {
      conditions.push("collected_at = ?");
      params.push(options.date);
    }

    const rows = await driver.getAllAsync<Record<string, unknown>>(
      `SELECT * FROM egg_collections WHERE ${conditions.join(" AND ")}
       ORDER BY collected_at DESC, COALESCE(collected_time, '00:00') DESC, created_at DESC`,
      params
    );
    return rows.map((r) => this.mapCollection(r));
  }

  async getCollectionById(id: EntityId): Promise<EggCollection | null> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM egg_collections WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    return row ? this.mapCollection(row) : null;
  }

  async createCollection(input: CreateCollectionInput): Promise<EggCollection> {
    const collectedAt = input.collectedAt.trim();
    if (!collectedAt) {
      throw new EggValidationError("EGG_DATE_REQUIRED");
    }
    const quantity = Math.floor(input.quantity);
    const brokenCount = Math.floor(input.brokenCount ?? 0);
    const dirtyCount = Math.floor(input.dirtyCount ?? 0);
    validateCollectionNumbers(quantity, brokenCount, dirtyCount);

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const item: EggCollection = {
      id: generateId("egg"),
      coopId: input.coopId ?? null,
      groupId: input.groupId ?? null,
      henId: input.henId ?? null,
      collectedAt,
      collectedTime: input.collectedTime?.trim() || now.slice(11, 16),
      quantity,
      brokenCount,
      dirtyCount,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.runAsync(
      `INSERT INTO egg_collections
       (id, coop_id, group_id, hen_id, collected_at, collected_time, quantity, broken_count, dirty_count, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.id,
        item.coopId ?? null,
        item.groupId ?? null,
        item.henId ?? null,
        item.collectedAt,
        item.collectedTime ?? null,
        item.quantity,
        item.brokenCount,
        item.dirtyCount,
        item.notes ?? null,
        item.createdAt,
        item.updatedAt,
      ]
    );

    return item;
  }

  async updateCollection(
    id: EntityId,
    input: UpdateCollectionInput
  ): Promise<EggCollection> {
    const current = await this.getCollectionById(id);
    if (!current) {
      throw new EggValidationError("NOT_FOUND");
    }

    const quantity =
      input.quantity !== undefined ? Math.floor(input.quantity) : current.quantity;
    const brokenCount =
      input.brokenCount !== undefined
        ? Math.floor(input.brokenCount)
        : current.brokenCount;
    const dirtyCount =
      input.dirtyCount !== undefined ? Math.floor(input.dirtyCount) : current.dirtyCount;
    validateCollectionNumbers(quantity, brokenCount, dirtyCount);

    const [allCollections, movements] = await Promise.all([
      this.listCollections({ includeDemo: false }),
      this.listMovements(false),
    ]);

    const simulated = allCollections.map((c) =>
      c.id === id ? { ...c, quantity, brokenCount } : c
    );
    const simulatedNet = simulated.reduce(
      (acc, c) => acc + Math.max(0, c.quantity - c.brokenCount),
      0
    );
    const outbound = movements.reduce((acc, m) => acc + m.quantity, 0);
    if (simulatedNet < outbound) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const updated: EggCollection = {
      ...current,
      coopId: input.coopId !== undefined ? input.coopId : current.coopId,
      groupId: input.groupId !== undefined ? input.groupId : current.groupId,
      henId: input.henId !== undefined ? input.henId : current.henId,
      collectedAt: input.collectedAt?.trim() || current.collectedAt,
      collectedTime:
        input.collectedTime !== undefined
          ? input.collectedTime?.trim() || null
          : current.collectedTime,
      quantity,
      brokenCount,
      dirtyCount,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };

    const driver = await this.ensureDriver();
    await driver.runAsync(
      `UPDATE egg_collections
       SET coop_id = ?, group_id = ?, hen_id = ?, collected_at = ?, collected_time = ?,
           quantity = ?, broken_count = ?, dirty_count = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        updated.coopId ?? null,
        updated.groupId ?? null,
        updated.henId ?? null,
        updated.collectedAt,
        updated.collectedTime ?? null,
        updated.quantity,
        updated.brokenCount,
        updated.dirtyCount,
        updated.notes ?? null,
        updated.updatedAt,
        id,
      ]
    );

    return updated;
  }

  async deleteCollection(id: EntityId): Promise<void> {
    const current = await this.getCollectionById(id);
    if (!current) return;

    const [allCollections, movements] = await Promise.all([
      this.listCollections({ includeDemo: false }),
      this.listMovements(false),
    ]);

    const remainingNet = allCollections
      .filter((c) => c.id !== id)
      .reduce((acc, c) => acc + Math.max(0, c.quantity - c.brokenCount), 0);
    const outbound = movements.reduce((acc, m) => acc + m.quantity, 0);
    if (remainingNet < outbound) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE egg_collections SET deleted_at = ?, updated_at = ? WHERE id = ?",
      [now, now, id]
    );
  }

  async listMovements(includeDemo: boolean): Promise<EggInventoryMovement[]> {
    const driver = await this.ensureDriver();
    const sql = includeDemo
      ? "SELECT * FROM egg_inventory_movements ORDER BY occurred_at DESC, created_at DESC"
      : "SELECT * FROM egg_inventory_movements WHERE id NOT LIKE 'demo-%' ORDER BY occurred_at DESC, created_at DESC";
    const rows = await driver.getAllAsync<{
      id: string;
      movement_type: EggMovementType;
      quantity: number;
      occurred_at: string;
      reference_type: EggMovementReferenceType;
      reference_id: string | null;
      notes: string | null;
      created_at: string;
    }>(sql);

    return rows.map((r) => ({
      id: r.id,
      movementType: r.movement_type,
      quantity: r.quantity,
      occurredAt: r.occurred_at,
      referenceType: r.reference_type,
      referenceId: r.reference_id,
      notes: r.notes,
      createdAt: r.created_at,
    }));
  }

  async recordMovement(input: CreateMovementInput): Promise<EggInventoryMovement> {
    const quantity = Math.floor(input.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new EggValidationError("EGG_QUANTITY_INVALID");
    }
    const occurredAt = input.occurredAt.trim();
    if (!occurredAt) {
      throw new EggValidationError("EGG_DATE_REQUIRED");
    }

    const driver = await this.ensureDriver();
    const refType = input.referenceType ?? "manual";
    if (input.referenceId) {
      const dup = await driver.getFirstAsync<{ id: string }>(
        "SELECT id FROM egg_inventory_movements WHERE reference_type = ? AND reference_id = ? AND movement_type = ?",
        [refType, input.referenceId, input.movementType]
      );
      if (dup) {
        throw new EggValidationError("EGG_DUPLICATE_MOVEMENT");
      }
    }

    const stock = await this.getStockSummary(false);
    if (quantity > stock.available) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const movement: EggInventoryMovement = {
      id: generateId("mov"),
      movementType: input.movementType,
      quantity,
      occurredAt,
      referenceType: refType,
      referenceId: input.referenceId ?? null,
      notes: input.notes?.trim() || null,
      createdAt: new Date().toISOString(),
    };

    await driver.runAsync(
      `INSERT INTO egg_inventory_movements
       (id, movement_type, quantity, occurred_at, reference_type, reference_id, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        movement.id,
        movement.movementType,
        movement.quantity,
        movement.occurredAt,
        movement.referenceType,
        movement.referenceId ?? null,
        movement.notes ?? null,
        movement.createdAt,
      ]
    );

    return movement;
  }

  async deleteMovement(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    await driver.runAsync("DELETE FROM egg_inventory_movements WHERE id = ?", [id]);
  }

  async getStockSummary(includeDemo: boolean): Promise<EggStockSummary> {
    const [collections, movements] = await Promise.all([
      this.listCollections({ includeDemo }),
      this.listMovements(includeDemo),
    ]);
    return computeEggStockSummary(collections, movements);
  }
}

interface StoredEggState {
  collections: EggCollection[];
  movements: EggInventoryMovement[];
}

const WEB_EGG_KEY = "flock:eggs:v3";

export class KeyValueEggRepository implements EggRepository {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  private async readState(): Promise<StoredEggState> {
    const raw = await this.store.getItem(WEB_EGG_KEY);
    if (!raw) return { collections: [], movements: [] };
    try {
      const parsed = JSON.parse(raw) as Partial<StoredEggState>;
      return {
        collections: parsed.collections ?? [],
        movements: parsed.movements ?? [],
      };
    } catch {
      return { collections: [], movements: [] };
    }
  }

  private async writeState(state: StoredEggState): Promise<void> {
    await this.store.setItem(WEB_EGG_KEY, JSON.stringify(state));
  }

  async listCollections(options: {
    includeDemo: boolean;
    coopId?: EntityId;
    henId?: EntityId;
    date?: string;
  }): Promise<EggCollection[]> {
    const state = await this.readState();
    const real = state.collections.filter((c) => !c.deletedAt);
    const all = options.includeDemo
      ? [...real, ...createDemoDataset().eggCollections]
      : real;

    return all
      .filter((c) => {
        if (options.coopId && c.coopId !== options.coopId) return false;
        if (options.henId && c.henId !== options.henId) return false;
        if (options.date && c.collectedAt !== options.date) return false;
        return true;
      })
      .sort((a, b) => b.collectedAt.localeCompare(a.collectedAt));
  }

  async getCollectionById(id: EntityId): Promise<EggCollection | null> {
    const state = await this.readState();
    return state.collections.find((c) => c.id === id && !c.deletedAt) ?? null;
  }

  async createCollection(input: CreateCollectionInput): Promise<EggCollection> {
    const collectedAt = input.collectedAt.trim();
    if (!collectedAt) throw new EggValidationError("EGG_DATE_REQUIRED");
    const quantity = Math.floor(input.quantity);
    const brokenCount = Math.floor(input.brokenCount ?? 0);
    const dirtyCount = Math.floor(input.dirtyCount ?? 0);
    validateCollectionNumbers(quantity, brokenCount, dirtyCount);

    const state = await this.readState();
    const now = new Date().toISOString();
    const item: EggCollection = {
      id: generateId("egg"),
      coopId: input.coopId ?? null,
      groupId: input.groupId ?? null,
      henId: input.henId ?? null,
      collectedAt,
      collectedTime: input.collectedTime?.trim() || now.slice(11, 16),
      quantity,
      brokenCount,
      dirtyCount,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.collections.unshift(item);
    await this.writeState(state);
    return item;
  }

  async updateCollection(
    id: EntityId,
    input: UpdateCollectionInput
  ): Promise<EggCollection> {
    const state = await this.readState();
    const idx = state.collections.findIndex((c) => c.id === id && !c.deletedAt);
    if (idx === -1) throw new EggValidationError("NOT_FOUND");

    const current = state.collections[idx];
    const quantity =
      input.quantity !== undefined ? Math.floor(input.quantity) : current.quantity;
    const brokenCount =
      input.brokenCount !== undefined
        ? Math.floor(input.brokenCount)
        : current.brokenCount;
    const dirtyCount =
      input.dirtyCount !== undefined ? Math.floor(input.dirtyCount) : current.dirtyCount;
    validateCollectionNumbers(quantity, brokenCount, dirtyCount);

    const simulatedNet = state.collections
      .filter((c) => !c.deletedAt)
      .map((c) => (c.id === id ? { ...c, quantity, brokenCount } : c))
      .reduce((acc, c) => acc + Math.max(0, c.quantity - c.brokenCount), 0);
    const outbound = state.movements.reduce((acc, m) => acc + m.quantity, 0);
    if (simulatedNet < outbound) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const updated: EggCollection = {
      ...current,
      coopId: input.coopId !== undefined ? input.coopId : current.coopId,
      groupId: input.groupId !== undefined ? input.groupId : current.groupId,
      henId: input.henId !== undefined ? input.henId : current.henId,
      collectedAt: input.collectedAt?.trim() || current.collectedAt,
      collectedTime:
        input.collectedTime !== undefined
          ? input.collectedTime?.trim() || null
          : current.collectedTime,
      quantity,
      brokenCount,
      dirtyCount,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };
    state.collections[idx] = updated;
    await this.writeState(state);
    return updated;
  }

  async deleteCollection(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.collections.findIndex((c) => c.id === id && !c.deletedAt);
    if (idx === -1) return;

    const remainingNet = state.collections
      .filter((c) => !c.deletedAt && c.id !== id)
      .reduce((acc, c) => acc + Math.max(0, c.quantity - c.brokenCount), 0);
    const outbound = state.movements.reduce((acc, m) => acc + m.quantity, 0);
    if (remainingNet < outbound) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const now = new Date().toISOString();
    state.collections[idx] = {
      ...state.collections[idx],
      deletedAt: now,
      updatedAt: now,
    };
    await this.writeState(state);
  }

  async listMovements(_includeDemo: boolean): Promise<EggInventoryMovement[]> {
    const state = await this.readState();
    return [...state.movements].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }

  async recordMovement(input: CreateMovementInput): Promise<EggInventoryMovement> {
    const quantity = Math.floor(input.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new EggValidationError("EGG_QUANTITY_INVALID");
    }
    const occurredAt = input.occurredAt.trim();
    if (!occurredAt) throw new EggValidationError("EGG_DATE_REQUIRED");

    const state = await this.readState();
    const refType = input.referenceType ?? "manual";
    if (
      input.referenceId &&
      state.movements.some(
        (m) =>
          m.referenceType === refType &&
          m.referenceId === input.referenceId &&
          m.movementType === input.movementType
      )
    ) {
      throw new EggValidationError("EGG_DUPLICATE_MOVEMENT");
    }

    const stock = computeEggStockSummary(
      state.collections.filter((c) => !c.deletedAt),
      state.movements
    );
    if (quantity > stock.available) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const movement: EggInventoryMovement = {
      id: generateId("mov"),
      movementType: input.movementType,
      quantity,
      occurredAt,
      referenceType: refType,
      referenceId: input.referenceId ?? null,
      notes: input.notes?.trim() || null,
      createdAt: new Date().toISOString(),
    };
    state.movements.unshift(movement);
    await this.writeState(state);
    return movement;
  }

  async deleteMovement(id: EntityId): Promise<void> {
    const state = await this.readState();
    state.movements = state.movements.filter((m) => m.id !== id);
    await this.writeState(state);
  }

  async getStockSummary(includeDemo: boolean): Promise<EggStockSummary> {
    const [collections, movements] = await Promise.all([
      this.listCollections({ includeDemo }),
      this.listMovements(includeDemo),
    ]);
    return computeEggStockSummary(collections, movements);
  }
}

export const eggRepository: EggRepository =
  Platform.OS === "web" ? new KeyValueEggRepository() : new SqliteEggRepository();
