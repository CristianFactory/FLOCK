import { useFocusEffect } from "expo-router";
import {
  CheckCircle2,
  ClipboardList,
  Coins,
  Edit3,
  Package,
  Plus,
  Receipt,
  ShoppingBag,
  Trash2,
  TrendingUp,
  User,
  XCircle,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  BuyerFormModal,
  type BuyerFormValues,
} from "../../components/economy/BuyerFormModal";
import {
  ExpenseFormModal,
  type ExpenseFormValues,
} from "../../components/economy/ExpenseFormModal";
import {
  OrderFormModal,
  type OrderFormValues,
} from "../../components/economy/OrderFormModal";
import { PaymentModal } from "../../components/economy/PaymentModal";
import {
  SaleFormModal,
  type SaleFormValues,
} from "../../components/economy/SaleFormModal";
import { ConfirmDeleteModal } from "../../components/flock/ConfirmDeleteModal";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { MetricTile } from "../../components/ui/MetricTile";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { SectionHeader } from "../../components/ui/SectionHeader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import {
  computeBuyerSummaries,
  computeEconomySummary,
  economyRepository,
} from "../../core/database/economyRepository";
import { eggRepository } from "../../core/database/eggRepository";
import { flockRepository } from "../../core/database/flockRepository";
import type {
  Buyer,
  Coop,
  Expense,
  Order,
  Payment,
  PaymentMethod,
  Sale,
} from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { mapEconomyError } from "../../core/utils/errorMessages";
import { formatCents, formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { RADIUS, SPACING } from "../../theme/tokens";
import { useFlockTheme } from "../../theme/ThemeProvider";

type EconomySegment = "summary" | "sales" | "orders" | "buyers" | "expenses";

export default function EconomyScreen() {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { settings, refreshSummary } = useFlockApp();

  const [segment, setSegment] = useState<EconomySegment>("summary");

  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [coops, setCoops] = useState<Coop[]>([]);
  const [availableEggs, setAvailableEggs] = useState(0);

  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [cancellingSale, setCancellingSale] = useState<Sale | null>(null);
  const [payingSale, setPayingSale] = useState<Sale | null>(null);

  const [orderModalOpen, setOrderModalOpen] = useState(false);

  const [buyerModalOpen, setBuyerModalOpen] = useState(false);
  const [editingBuyer, setEditingBuyer] = useState<Buyer | null>(null);
  const [deletingBuyer, setDeletingBuyer] = useState<Buyer | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);

  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [bList, sList, oList, pList, eList, cList, stock] = await Promise.all([
      economyRepository.listBuyers(),
      economyRepository.listSales(),
      economyRepository.listOrders(),
      economyRepository.listPayments(),
      economyRepository.listExpenses(),
      flockRepository.listCoops(false),
      eggRepository.getStockSummary(false),
    ]);
    setBuyers(bList);
    setSales(sList);
    setOrders(oList);
    setPayments(pList);
    setExpenses(eList);
    setCoops(cList);
    setAvailableEggs(stock.available);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const summary = useMemo(
    () =>
      computeEconomySummary(
        sales,
        expenses,
        orders,
        availableEggs,
        settings.eggPricing
      ),
    [sales, expenses, orders, availableEggs, settings.eggPricing]
  );

  const buyerSummaries = useMemo(
    () => computeBuyerSummaries(buyers, sales),
    [buyers, sales]
  );

  const buyerNameById = useMemo(
    () => new Map(buyers.map((b) => [b.id, b.name])),
    [buyers]
  );

  const coopNameById = useMemo(
    () => new Map(coops.map((c) => [c.id, c.name])),
    [coops]
  );

  const handleCreateSale = async (values: SaleFormValues) => {
    setFormError(null);
    try {
      await economyRepository.createSale(values);
      setSaleModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleCancelSale = async () => {
    if (!cancellingSale) return;
    await economyRepository.cancelSale(cancellingSale.id);
    setCancellingSale(null);
    await loadData();
    await refreshSummary();
  };

  const handleRecordPayment = async (
    amountCents: number,
    paidAt: string,
    method: PaymentMethod,
    notes: string
  ) => {
    if (!payingSale) return;
    setFormError(null);
    try {
      await economyRepository.recordPayment({
        saleId: payingSale.id,
        amountCents,
        paidAt,
        method,
        notes,
      });
      setPayingSale(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleCreateOrder = async (values: OrderFormValues) => {
    setFormError(null);
    try {
      await economyRepository.createOrder(values);
      setOrderModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleOrderStatus = async (
    order: Order,
    status: "prepared" | "delivered" | "cancelled"
  ) => {
    await economyRepository.updateOrderStatus(
      order.id,
      status,
      undefined,
      status === "delivered"
        ? { paidCents: order.agreedTotalCents, method: "cash" }
        : undefined
    );
    await loadData();
    await refreshSummary();
  };

  const handleSaveBuyer = async (values: BuyerFormValues) => {
    setFormError(null);
    try {
      if (editingBuyer) {
        await economyRepository.updateBuyer(editingBuyer.id, values);
      } else {
        await economyRepository.createBuyer(values);
      }
      setBuyerModalOpen(false);
      setEditingBuyer(null);
      await loadData();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleDeleteBuyer = async () => {
    if (!deletingBuyer) return;
    await economyRepository.deleteBuyer(deletingBuyer.id);
    setDeletingBuyer(null);
    await loadData();
  };

  const handleCreateExpense = async (values: ExpenseFormValues) => {
    setFormError(null);
    try {
      await economyRepository.createExpense(values);
      setExpenseModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleDeleteExpense = async () => {
    if (!deletingExpense) return;
    await economyRepository.deleteExpense(deletingExpense.id);
    setDeletingExpense(null);
    await loadData();
    await refreshSummary();
  };

  const openPrimaryAction = () => {
    setFormError(null);
    if (segment === "orders") {
      setOrderModalOpen(true);
    } else if (segment === "buyers") {
      setEditingBuyer(null);
      setBuyerModalOpen(true);
    } else if (segment === "expenses") {
      setExpenseModalOpen(true);
    } else {
      setSaleModalOpen(true);
    }
  };

  const primaryActionLabel =
    segment === "orders"
      ? t.economy.orders.newOrder
      : segment === "buyers"
        ? t.economy.buyers.newBuyer
        : segment === "expenses"
          ? t.economy.expenses.newExpense
          : t.economy.sales.newSale;

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: palette.text }]}>{t.economy.title}</Text>
          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            {t.economy.subtitle}
          </Text>
        </View>
        <Pressable
          onPress={openPrimaryAction}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: palette.primary },
            pressed && { opacity: 0.85 },
          ]}
        >
          <Plus size={18} color={palette.onPrimary} />
          <Text style={[styles.addButtonText, { color: palette.onPrimary }]}>
            {primaryActionLabel}
          </Text>
        </Pressable>
      </View>

      {/* Segments */}
      <SegmentedControl<EconomySegment>
        value={segment}
        onChange={setSegment}
        options={[
          { value: "summary", label: t.economy.segments.summary },
          { value: "sales", label: t.economy.segments.sales },
          { value: "orders", label: t.economy.segments.orders },
          { value: "buyers", label: t.economy.segments.buyers },
          { value: "expenses", label: t.economy.segments.expenses },
        ]}
      />

      {/* SEGMENT 1: SUMMARY */}
      {segment === "summary" ? (
        <>
          <View style={styles.grid}>
            <MetricTile
              label={t.economy.summary.collectedIncome}
              value={formatCents(summary.totalSalesCollectedCents, locale)}
              icon={<Coins size={18} color={palette.success} />}
            />
            <MetricTile
              label={t.economy.summary.expenses}
              value={formatCents(summary.totalExpensesCents, locale)}
              icon={<Receipt size={18} color={palette.danger} />}
            />
          </View>
          <View style={styles.grid}>
            <MetricTile
              label={t.economy.summary.netProfit}
              value={formatCents(summary.netProfitCents, locale)}
              icon={<TrendingUp size={18} color={palette.primary} />}
            />
            <MetricTile
              label={t.economy.summary.pendingReceivables}
              value={formatCents(summary.pendingReceivablesCents, locale)}
              icon={<ShoppingBag size={18} color={palette.warning} />}
            />
          </View>
          <View style={styles.grid}>
            <MetricTile
              label={t.economy.summary.pendingOrders}
              value={String(summary.pendingOrdersCount)}
              icon={<ClipboardList size={18} color={palette.primary} />}
            />
            <MetricTile
              label={t.economy.summary.eggsSold}
              value={String(summary.totalEggsSold)}
              icon={<Package size={18} color={palette.accent} />}
            />
          </View>

          {/* Theoretical stock value clearly separated from real cash */}
          <Card variant="muted">
            <View style={styles.stockValHeader}>
              <Text style={[styles.stockValTitle, { color: palette.text }]}>
                {t.economy.summary.estimatedStockTitle}
              </Text>
              <Text style={[styles.stockValAmount, { color: palette.primary }]}>
                {formatCents(summary.estimatedStockValueCents, locale)}
              </Text>
            </View>
            <Text style={[styles.metaText, { color: palette.textSecondary }]}>
              {summary.availableEggs} {t.common.eggsUnit} ·{" "}
              {t.economy.summary.estimatedStockNote}
            </Text>
          </Card>

          {/* Debts by buyer */}
          <View style={styles.section}>
            <SectionHeader title={t.economy.summary.debtsByBuyer} />
            <Card>
              {buyerSummaries.some((b) => b.totalOwedCents > 0) ? (
                <View style={styles.list}>
                  {buyerSummaries
                    .filter((b) => b.totalOwedCents > 0)
                    .map((b, idx) => (
                      <View
                        key={b.buyerId}
                        style={[
                          styles.rowItem,
                          idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                        ]}
                      >
                        <Text style={[styles.rowTitle, { color: palette.text }]}>
                          {b.buyerName}
                        </Text>
                        <Text style={[styles.rowAmount, { color: palette.warning }]}>
                          {formatCents(b.totalOwedCents, locale)}
                        </Text>
                      </View>
                    ))}
                </View>
              ) : (
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                  {t.economy.summary.noDebts}
                </Text>
              )}
            </Card>
          </View>
        </>
      ) : null}

      {/* SEGMENT 2: SALES & PAYMENTS */}
      {segment === "sales" ? (
        <>
          {sales.length > 0 ? (
            <View style={styles.cardList}>
              {sales.map((s) => {
                const buyerName = s.buyerId
                  ? buyerNameById.get(s.buyerId) ?? t.economy.sales.occasionalBuyer
                  : t.economy.sales.occasionalBuyer;
                const remaining = Math.max(0, s.totalCents - s.paidCents);

                return (
                  <Card key={s.id} variant={s.isCancelled ? "muted" : "default"}>
                    <View style={styles.cardTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: palette.text }]}>
                          {buyerName} · {s.eggQuantity} {t.common.eggsUnit}
                        </Text>
                        <Text style={[styles.metaText, { color: palette.textMuted }]}>
                          {formatDateShort(s.soldAt, locale)} ·{" "}
                          {formatCents(s.totalCents, locale)}
                          {!s.isCancelled
                            ? ` (${t.economy.sales.paidLabel}: ${formatCents(s.paidCents, locale)})`
                            : ""}
                        </Text>
                      </View>
                      {s.isCancelled ? (
                        <Badge label={t.economy.sales.cancelledBadge} tone="danger" />
                      ) : (
                        <Badge
                          label={t.economy.paymentStatuses[s.paymentStatus]}
                          tone={
                            s.paymentStatus === "paid"
                              ? "accent"
                              : s.paymentStatus === "partial"
                                ? "warning"
                                : "danger"
                          }
                        />
                      )}
                    </View>

                    {!s.isCancelled ? (
                      <View style={styles.actionsWrap}>
                        {remaining > 0 ? (
                          <Pressable
                            onPress={() => {
                              setFormError(null);
                              setPayingSale(s);
                            }}
                            style={[
                              styles.pillAction,
                              {
                                backgroundColor: palette.primarySoft,
                                borderColor: palette.primary,
                              },
                            ]}
                          >
                            <Coins size={13} color={palette.primary} />
                            <Text style={[styles.pillText, { color: palette.primary }]}>
                              {t.economy.sales.recordPayment}
                            </Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          onPress={() => setCancellingSale(s)}
                          style={[
                            styles.pillAction,
                            {
                              backgroundColor: palette.dangerSoft,
                              borderColor: palette.danger,
                            },
                          ]}
                        >
                          <XCircle size={13} color={palette.danger} />
                          <Text style={[styles.pillText, { color: palette.danger }]}>
                            {t.economy.sales.cancelSale}
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </Card>
                );
              })}
            </View>
          ) : (
            <Card variant="muted">
              <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                {t.economy.sales.noSales}
              </Text>
            </Card>
          )}

          {payments.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={t.economy.sales.paymentHistory} />
              <Card>
                <View style={styles.list}>
                  {payments.slice(0, 15).map((p, idx) => (
                    <View
                      key={p.id}
                      style={[
                        styles.rowItem,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, { color: palette.text }]}>
                          {formatCents(p.amountCents, locale)} ·{" "}
                          {t.economy.paymentMethods[p.method]}
                        </Text>
                        <Text style={[styles.metaText, { color: palette.textMuted }]}>
                          {formatDateShort(p.paidAt, locale)}
                          {p.buyerId && buyerNameById.get(p.buyerId)
                            ? ` · ${buyerNameById.get(p.buyerId)}`
                            : ""}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </Card>
            </View>
          ) : null}
        </>
      ) : null}

      {/* SEGMENT 3: ORDERS */}
      {segment === "orders" ? (
        orders.length > 0 ? (
          <View style={styles.cardList}>
            {orders.map((o) => {
              const buyerName =
                o.buyerId !== "occasional"
                  ? buyerNameById.get(o.buyerId) ?? t.economy.sales.occasionalBuyer
                  : o.buyerNameNote || t.economy.sales.occasionalBuyer;
              const isOpen = o.status === "pending" || o.status === "prepared";

              return (
                <Card key={o.id}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: palette.text }]}>
                        {buyerName} · {o.eggQuantity} {t.common.eggsUnit}
                      </Text>
                      <Text style={[styles.metaText, { color: palette.textMuted }]}>
                        {formatCents(o.agreedTotalCents, locale)}
                        {o.dueDate ? ` · ${formatDateShort(o.dueDate, locale)}` : ""}
                      </Text>
                    </View>
                    <Badge
                      label={t.economy.orders.statuses[o.status]}
                      tone={
                        o.status === "delivered"
                          ? "accent"
                          : o.status === "cancelled"
                            ? "danger"
                            : "warning"
                      }
                    />
                  </View>

                  {isOpen ? (
                    <View style={styles.actionsWrap}>
                      {o.status === "pending" ? (
                        <Pressable
                          onPress={() => handleOrderStatus(o, "prepared")}
                          style={[
                            styles.pillAction,
                            {
                              backgroundColor: palette.surfaceMuted,
                              borderColor: palette.border,
                            },
                          ]}
                        >
                          <Text style={[styles.pillText, { color: palette.text }]}>
                            {t.economy.orders.markPrepared}
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => handleOrderStatus(o, "delivered")}
                        style={[
                          styles.pillAction,
                          {
                            backgroundColor: palette.primarySoft,
                            borderColor: palette.primary,
                          },
                        ]}
                      >
                        <CheckCircle2 size={13} color={palette.primary} />
                        <Text style={[styles.pillText, { color: palette.primary }]}>
                          {t.economy.orders.markDelivered}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleOrderStatus(o, "cancelled")}
                        style={[
                          styles.pillAction,
                          {
                            backgroundColor: palette.dangerSoft,
                            borderColor: palette.danger,
                          },
                        ]}
                      >
                        <XCircle size={13} color={palette.danger} />
                        <Text style={[styles.pillText, { color: palette.danger }]}>
                          {t.economy.orders.cancelOrder}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.economy.orders.noOrders}
            </Text>
          </Card>
        )
      ) : null}

      {/* SEGMENT 4: BUYERS */}
      {segment === "buyers" ? (
        buyers.length > 0 ? (
          <View style={styles.cardList}>
            {buyers.map((b) => {
              const debt = buyerSummaries.find((d) => d.buyerId === b.id);
              return (
                <Card key={b.id}>
                  <View style={styles.cardTop}>
                    <View style={styles.buyerLeft}>
                      <User size={16} color={palette.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: palette.text }]}>
                          {b.name}
                        </Text>
                        <Text style={[styles.metaText, { color: palette.textMuted }]}>
                          {t.economy.buyers.totalPurchased}:{" "}
                          {formatCents(debt?.totalPurchasedCents ?? 0, locale)}
                          {b.phone ? ` · ${b.phone}` : ""}
                        </Text>
                      </View>
                    </View>
                    {(debt?.totalOwedCents ?? 0) > 0 ? (
                      <Badge
                        label={formatCents(debt!.totalOwedCents, locale)}
                        tone="warning"
                      />
                    ) : null}
                  </View>

                  <View style={styles.actionsWrap}>
                    <Pressable
                      onPress={() => {
                        setFormError(null);
                        setEditingBuyer(b);
                        setBuyerModalOpen(true);
                      }}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.surfaceMuted,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Edit3 size={13} color={palette.text} />
                      <Text style={[styles.pillText, { color: palette.text }]}>
                        {t.flock.actions.edit}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setDeletingBuyer(b)}
                      style={[
                        styles.pillAction,
                        {
                          backgroundColor: palette.dangerSoft,
                          borderColor: palette.danger,
                        },
                      ]}
                    >
                      <Trash2 size={13} color={palette.danger} />
                    </Pressable>
                  </View>
                </Card>
              );
            })}
          </View>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.economy.buyers.noBuyers}
            </Text>
          </Card>
        )
      ) : null}

      {/* SEGMENT 5: EXPENSES */}
      {segment === "expenses" ? (
        expenses.length > 0 ? (
          <View style={styles.cardList}>
            {expenses.map((ex) => {
              const catLabel = ex.customCategory
                ? ex.customCategory
                : t.economy.expenses.categories[ex.category];
              return (
                <Card key={ex.id}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: palette.text }]}>
                        {ex.title}
                      </Text>
                      <Text style={[styles.metaText, { color: palette.textMuted }]}>
                        {catLabel} · {formatDateShort(ex.incurredAt, locale)}
                        {ex.coopId && coopNameById.get(ex.coopId)
                          ? ` · ${coopNameById.get(ex.coopId)}`
                          : ""}
                      </Text>
                    </View>
                    <View style={styles.expenseRight}>
                      <Text style={[styles.expenseAmount, { color: palette.danger }]}>
                        -{formatCents(ex.amountCents, locale)}
                      </Text>
                      {ex.sourceMovementId ? (
                        <Badge label={t.economy.expenses.autoLinkedBadge} tone="neutral" />
                      ) : (
                        <Pressable
                          onPress={() => setDeletingExpense(ex)}
                          style={[
                            styles.smallTrash,
                            { backgroundColor: palette.dangerSoft },
                          ]}
                        >
                          <Trash2 size={13} color={palette.danger} />
                        </Pressable>
                      )}
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        ) : (
          <Card variant="muted">
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {t.economy.expenses.noExpenses}
            </Text>
          </Card>
        )
      ) : null}

      {/* Modals */}
      <SaleFormModal
        visible={saleModalOpen}
        availableEggs={availableEggs}
        pricing={settings.eggPricing}
        buyers={buyers}
        errorMessage={formError}
        onSubmit={handleCreateSale}
        onClose={() => setSaleModalOpen(false)}
      />

      <ConfirmDeleteModal
        visible={Boolean(cancellingSale)}
        title={t.economy.sales.cancelSale}
        message={t.economy.sales.cancelSaleConfirm}
        confirmLabel={t.economy.sales.cancelSale}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleCancelSale}
        onCancel={() => setCancellingSale(null)}
      />

      <PaymentModal
        visible={Boolean(payingSale)}
        sale={payingSale}
        errorMessage={formError}
        onSubmit={handleRecordPayment}
        onClose={() => setPayingSale(null)}
      />

      <OrderFormModal
        visible={orderModalOpen}
        availableEggs={availableEggs}
        pricing={settings.eggPricing}
        buyers={buyers}
        errorMessage={formError}
        onSubmit={handleCreateOrder}
        onClose={() => setOrderModalOpen(false)}
      />

      <BuyerFormModal
        visible={buyerModalOpen}
        initialBuyer={editingBuyer}
        errorMessage={formError}
        onSubmit={handleSaveBuyer}
        onClose={() => {
          setBuyerModalOpen(false);
          setEditingBuyer(null);
        }}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingBuyer)}
        title={t.flock.actions.confirmDeleteTitle}
        message={t.economy.buyers.deleteBuyerConfirm}
        confirmLabel={t.flock.actions.delete}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleDeleteBuyer}
        onCancel={() => setDeletingBuyer(null)}
      />

      <ExpenseFormModal
        visible={expenseModalOpen}
        coops={coops}
        errorMessage={formError}
        onSubmit={handleCreateExpense}
        onClose={() => setExpenseModalOpen(false)}
      />

      <ConfirmDeleteModal
        visible={Boolean(deletingExpense)}
        title={t.flock.actions.confirmDeleteTitle}
        message={t.economy.expenses.deleteExpenseConfirm}
        confirmLabel={t.flock.actions.delete}
        cancelLabel={t.flock.actions.cancel}
        onConfirm={handleDeleteExpense}
        onCancel={() => setDeletingExpense(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.md,
    paddingTop: SPACING.xs,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.full,
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
  grid: {
    flexDirection: "row",
    gap: SPACING.md,
  },
  stockValHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  stockValTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  stockValAmount: {
    fontSize: 16,
    fontWeight: "800",
  },
  section: {
    gap: SPACING.sm,
  },
  list: {
    gap: 0,
  },
  cardList: {
    gap: SPACING.md,
  },
  rowItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: SPACING.sm + 2,
    gap: SPACING.md,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  rowAmount: {
    fontSize: 14,
    fontWeight: "800",
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  buyerLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm + 2,
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  metaText: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  actionsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs + 2,
    marginTop: SPACING.md,
  },
  pillAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  expenseRight: {
    alignItems: "flex-end",
    gap: 4,
  },
  expenseAmount: {
    fontSize: 15,
    fontWeight: "800",
  },
  smallTrash: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.full,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontSize: 13,
    textAlign: "center",
  },
});
