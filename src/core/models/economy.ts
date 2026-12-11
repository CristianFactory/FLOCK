import type { CurrencyCode, EntityId, ISODateOnlyString, SyncMetadata } from "./common";

export interface EggPricingConfig {
  packSize: number;
  packPriceCents: number;
  currency: CurrencyCode;
}

export const DEFAULT_EGG_PRICING: EggPricingConfig = {
  packSize: 12,
  packPriceCents: 250, // 2,50 EUR
  currency: "EUR",
};

export interface Buyer extends SyncMetadata {
  id: EntityId;
  name: string;
  phone?: string | null;
  email?: string | null;
  addressNote?: string | null;
  preferredPackSize?: number | null;
  notes?: string | null;
}

export type OrderStatus = "pending" | "prepared" | "delivered" | "cancelled";

export interface Order extends SyncMetadata {
  id: EntityId;
  buyerId: EntityId;
  buyerNameNote?: string | null;
  orderDate: ISODateOnlyString;
  dueDate?: ISODateOnlyString | null;
  eggQuantity: number;
  agreedTotalCents: number;
  status: OrderStatus;
  notes?: string | null;
}

export type PaymentStatus = "paid" | "partial" | "pending";

export interface Sale extends SyncMetadata {
  id: EntityId;
  buyerId?: EntityId | null;
  orderId?: EntityId | null;
  soldAt: ISODateOnlyString;
  eggQuantity: number;
  unitPackSize: number;
  unitPackPriceCents: number;
  totalCents: number;
  paidCents: number;
  paymentStatus: PaymentStatus;
  isCancelled?: boolean;
  notes?: string | null;
}

export type ExpenseCategory =
  | "feed"
  | "health"
  | "equipment"
  | "birds"
  | "maintenance"
  | "transport"
  | "other";

export interface Expense extends SyncMetadata {
  id: EntityId;
  category: ExpenseCategory;
  customCategory?: string | null;
  coopId?: EntityId | null;
  title: string;
  amountCents: number;
  incurredAt: ISODateOnlyString;
  supplier?: string | null;
  sourceMovementId?: string | null;
  notes?: string | null;
}

export type PaymentMethod = "cash" | "transfer" | "bizum" | "other";

export interface Payment extends SyncMetadata {
  id: EntityId;
  buyerId?: EntityId | null;
  saleId?: EntityId | null;
  orderId?: EntityId | null;
  amountCents: number;
  paidAt: ISODateOnlyString;
  method: PaymentMethod;
  notes?: string | null;
}

export interface DebtSummary {
  buyerId: EntityId;
  buyerName: string;
  totalPurchasedCents: number;
  totalOwedCents: number;
  unpaidSalesCount: number;
}

export interface ProfitabilityMetrics {
  totalIncomeCents: number;
  totalExpensesCents: number;
  netProfitCents: number;
  pendingReceivablesCents: number;
  estimatedCostPerEggCents: number | null;
  estimatedCostPerDozenCents: number | null;
}

export interface EconomySummary {
  totalSalesCollectedCents: number;
  totalSalesBilledCents: number;
  totalExpensesCents: number;
  netProfitCents: number;
  pendingReceivablesCents: number;
  pendingOrdersCount: number;
  totalEggsSold: number;
  availableEggs: number;
  estimatedStockValueCents: number;
}
