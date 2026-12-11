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
vi.mock("expo-notifications", () => ({
  setNotificationChannelAsync: async () => {},
  getPermissionsAsync: async () => ({ status: "granted" }),
  requestPermissionsAsync: async () => ({ status: "granted" }),
  scheduleNotificationAsync: async () => "notif-1",
  cancelScheduledNotificationAsync: async () => {},
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: "date" },
}));

import type { KeyValueStore } from "../src/core/database/flockRepository";
import { KeyValueReminderRepository } from "../src/core/database/reminderRepository";
import { DEFAULT_NOTIFICATION_PREFS } from "../src/core/models";
import {
  computeAutomaticAlerts,
  computeNextDueDate,
} from "../src/core/notifications/notificationService";

class InMemoryStore implements KeyValueStore {
  private map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
}

describe("FLOCK Phase 9: Notifications & Reminders", () => {
  it("creates, snoozes, cancels, and schedules next occurrence on recurring completion", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueReminderRepository(store);

    const rem = await repo.createReminder({
      title: "Limpiar bebederos",
      category: "cleaning",
      dueAt: "2026-12-10",
      dueTime: "08:30",
      frequency: "custom",
      customIntervalDays: 3,
    });

    const next = await repo.completeReminder(rem.id);
    expect(next).not.toBeNull();
    expect(next?.dueAt).toBe("2026-12-13");

    const snoozed = await repo.snoozeReminder(next!.id, 2);
    expect(snoozed.dueAt).toBe("2026-12-15");

    await repo.cancelReminder(snoozed.id);

    // Simulate restart
    const repoAfterRestart = new KeyValueReminderRepository(store);
    const list = await repoAfterRestart.listReminders();
    expect(list.length).toBe(2);
    expect(list.find((r) => r.id === rem.id)?.isCompleted).toBe(true);
    expect(list.find((r) => r.id === snoozed.id)?.isCancelled).toBe(true);

    expect(computeNextDueDate("2026-12-10", "daily")).toBe("2026-12-11");
    expect(computeNextDueDate("2026-12-10", "weekly")).toBe("2026-12-17");
    expect(computeNextDueDate("2026-12-10", "once")).toBeNull();
  });

  it("computes automatic alerts without duplicates and respects payment category toggle", () => {
    const refDate = new Date("2026-12-10T12:00:00Z");
    const baseInput = {
      healthRecords: [
        {
          id: "h1",
          targetType: "coop" as const,
          targetId: "c1",
          type: "vaccination" as const,
          title: "Vacuna Newcastle",
          severity: "medium" as const,
          status: "active" as const,
          recordedAt: "2026-11-01",
          nextDueAt: "2026-12-09",
          createdAt: "",
          updatedAt: "",
        },
      ],
      kitItems: [],
      feedSupplies: [
        {
          id: "f1",
          name: "Pienso",
          category: "layer_feed" as const,
          quantity: 2,
          unit: "kg" as const,
          lowStockThreshold: 5,
          costPerUnitCents: 60,
          createdAt: "",
          updatedAt: "",
        },
      ],
      orders: [
        {
          id: "o1",
          buyerId: "b1",
          orderDate: "2026-12-10",
          dueDate: "2026-12-12",
          eggQuantity: 12,
          agreedTotalCents: 250,
          status: "pending" as const,
          createdAt: "",
          updatedAt: "",
        },
      ],
      sales: [
        {
          id: "s1",
          soldAt: "2026-12-09",
          eggQuantity: 12,
          unitPackSize: 12,
          unitPackPriceCents: 250,
          totalCents: 250,
          paidCents: 0,
          paymentStatus: "pending" as const,
          createdAt: "",
          updatedAt: "",
        },
      ],
      referenceDate: refDate,
    };

    // Payments disabled by default
    const alertsDefault = computeAutomaticAlerts({
      ...baseInput,
      prefs: DEFAULT_NOTIFICATION_PREFS,
    });
    expect(alertsDefault.some((a) => a.category === "payments")).toBe(false);
    expect(alertsDefault.length).toBe(3);

    // Enable payments
    const alertsWithPayments = computeAutomaticAlerts({
      ...baseInput,
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, payments: true },
    });
    expect(alertsWithPayments.some((a) => a.category === "payments")).toBe(true);
    expect(alertsWithPayments.length).toBe(4);
  });
});
