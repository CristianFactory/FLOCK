import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { isLowFeedStock } from "../database/feedRepository";
import { getKitItemAlert } from "../database/healthRepository";
import type {
  AutomaticAlertItem,
  FeedSupply,
  HealthRecord,
  MedicineKitItem,
  NotificationCategoryPrefs,
  Order,
  Reminder,
  Sale,
} from "../models";

export async function requestLocalNotificationPermissions(): Promise<
  "granted" | "denied" | "unavailable"
> {
  if (Platform.OS === "web") {
    return "unavailable";
  }
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("flock-reminders", {
        name: "FLOCK",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === "granted") {
      return "granted";
    }
    const asked = await Notifications.requestPermissionsAsync();
    return asked.status === "granted" ? "granted" : "denied";
  } catch {
    return "unavailable";
  }
}

export async function cancelScheduledNotification(
  notificationId?: string | null
): Promise<void> {
  if (!notificationId || Platform.OS === "web") return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Ignore if already fired or cancelled
  }
}

export async function scheduleReminderNotification(
  reminder: Reminder
): Promise<string | null> {
  if (Platform.OS === "web" || reminder.isCompleted || reminder.isCancelled) {
    return null;
  }
  if (reminder.notificationId) {
    await cancelScheduledNotification(reminder.notificationId);
  }

  const time = reminder.dueTime?.trim() || "09:00";
  const targetDate = new Date(`${reminder.dueAt}T${time}:00`);
  if (Number.isNaN(targetDate.getTime()) || targetDate.getTime() <= Date.now()) {
    return null;
  }

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "FLOCK",
        body: reminder.title,
        data: { reminderId: reminder.id, category: reminder.category },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: targetDate,
      },
    });
    return id;
  } catch {
    return null;
  }
}

export function computeNextDueDate(
  dueAt: string,
  frequency: Reminder["frequency"],
  customIntervalDays?: number | null
): string | null {
  if (frequency === "once") return null;
  const d = new Date(`${dueAt}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;

  if (frequency === "daily") {
    d.setUTCDate(d.getUTCDate() + 1);
  } else if (frequency === "weekly") {
    d.setUTCDate(d.getUTCDate() + 7);
  } else if (frequency === "monthly") {
    d.setUTCMonth(d.getUTCMonth() + 1);
  } else if (frequency === "custom") {
    const days = Math.max(1, customIntervalDays ?? 1);
    d.setUTCDate(d.getUTCDate() + days);
  }
  return d.toISOString().slice(0, 10);
}

export function computeAutomaticAlerts(input: {
  healthRecords: HealthRecord[];
  kitItems: MedicineKitItem[];
  feedSupplies: FeedSupply[];
  orders: Order[];
  sales: Sale[];
  prefs: NotificationCategoryPrefs;
  referenceDate?: Date;
}): AutomaticAlertItem[] {
  const ref = input.referenceDate ?? new Date();
  const today = ref.toISOString().slice(0, 10);
  const alerts: AutomaticAlertItem[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: AutomaticAlertItem) => {
    if (seenKeys.has(item.sourceKey)) return;
    seenKeys.add(item.sourceKey);
    alerts.push(item);
  };

  if (input.prefs.health) {
    for (const r of input.healthRecords) {
      if (r.deletedAt || r.status === "resolved") continue;
      if (r.nextDueAt) {
        pushUnique({
          id: `auto-hlth-due-${r.id}`,
          sourceKey: `health:due:${r.id}`,
          category: "health",
          title: r.title,
          dueAt: r.nextDueAt,
          isOverdue: r.nextDueAt < today,
          route: "/(tabs)/health",
        });
      } else if (r.type === "treatment" || r.type === "illness") {
        pushUnique({
          id: `auto-hlth-act-${r.id}`,
          sourceKey: `health:active:${r.id}`,
          category: "health",
          title: r.title,
          dueAt: r.endDate ?? r.recordedAt,
          isOverdue: Boolean(r.endDate && r.endDate < today),
          route: "/(tabs)/health",
        });
      }
    }
  }

  if (input.prefs.inventory) {
    for (const k of input.kitItems) {
      if (k.deletedAt) continue;
      const kitAlert = getKitItemAlert(k, ref);
      if (kitAlert) {
        pushUnique({
          id: `auto-kit-${k.id}`,
          sourceKey: `kit:${k.id}`,
          category: "inventory",
          title: k.name,
          dueAt: k.expiresAt ?? today,
          isOverdue: kitAlert === "expired" || kitAlert === "out_of_stock",
          route: "/(tabs)/health",
        });
      }
    }

    for (const f of input.feedSupplies) {
      if (f.deletedAt) continue;
      if (isLowFeedStock(f)) {
        pushUnique({
          id: `auto-feed-${f.id}`,
          sourceKey: `feed:${f.id}`,
          category: "inventory",
          title: f.name,
          dueAt: today,
          isOverdue: f.quantity <= 0,
          route: "/(tabs)/feed",
        });
      }
    }
  }

  if (input.prefs.orders) {
    for (const o of input.orders) {
      if (o.deletedAt || (o.status !== "pending" && o.status !== "prepared")) continue;
      const due = o.dueDate ?? o.orderDate;
      pushUnique({
        id: `auto-ord-${o.id}`,
        sourceKey: `order:${o.id}`,
        category: "orders",
        title: `${o.eggQuantity} eggs`,
        dueAt: due,
        isOverdue: due < today,
        route: "/(tabs)/economy",
      });
    }
  }

  if (input.prefs.payments) {
    for (const s of input.sales) {
      if (s.deletedAt || s.isCancelled || s.paymentStatus === "paid") continue;
      pushUnique({
        id: `auto-pay-${s.id}`,
        sourceKey: `payment:${s.id}`,
        category: "payments",
        title: `${s.eggQuantity} eggs`,
        dueAt: s.soldAt,
        isOverdue: s.soldAt < today,
        route: "/(tabs)/economy",
      });
    }
  }

  return alerts.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}
