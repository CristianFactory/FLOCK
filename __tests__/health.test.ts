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

import type { KeyValueStore } from "../src/core/database/flockRepository";
import {
  computeHealthAlerts,
  getKitItemAlert,
  HealthValidationError,
  KeyValueHealthRepository,
} from "../src/core/database/healthRepository";

class InMemoryStore implements KeyValueStore {
  private map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
}

describe("FLOCK Phase 4: Health, Treatments, Prevention & Medicine Kit", () => {
  it("creates, updates, filters by target, persists across restart, and deletes health records", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueHealthRepository(store);

    const rec = await repo.createRecord({
      targetType: "hen",
      targetId: "hen-1",
      type: "illness",
      title: "Cojera leve",
      symptoms: "Apoya poco la pata derecha",
      severity: "low",
      status: "active",
      recordedAt: "2026-12-10",
    });

    await repo.updateRecord(rec.id, { status: "monitoring" });

    // Simulate app restart
    const repoAfterRestart = new KeyValueHealthRepository(store);
    const henRecords = await repoAfterRestart.listRecords({
      targetType: "hen",
      targetId: "hen-1",
    });
    expect(henRecords.length).toBe(1);
    expect(henRecords[0].status).toBe("monitoring");

    await repoAfterRestart.deleteRecord(rec.id);
    expect(
      (await repoAfterRestart.listRecords({ targetType: "hen", targetId: "hen-1" }))
        .length
    ).toBe(0);
  });

  it("creates preventive care records with automatic reminders and computes alerts", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueHealthRepository(store);
    const refDate = new Date("2026-12-10T12:00:00Z");

    await repo.createRecord({
      targetType: "coop",
      targetId: "coop-1",
      type: "treatment",
      title: "Tratamiento respiratorio",
      severity: "high",
      medication: "Producto indicado",
      dosage: "2 ml/litro",
      status: "active",
      recordedAt: "2026-12-09",
      startDate: "2026-12-09",
      endDate: "2026-12-12",
    });

    await repo.createRecord({
      targetType: "group",
      targetId: "group-1",
      type: "deworming",
      title: "Desparasitación trimestral",
      severity: "low",
      status: "active",
      recordedAt: "2026-12-10",
      nextDueAt: "2026-12-20",
      createReminder: true,
    });

    const reminders = await repo.listHealthReminders();
    expect(reminders.length).toBe(1);
    expect(reminders[0].dueAt).toBe("2026-12-20");
    expect(reminders[0].isCompleted).toBe(false);

    await repo.toggleReminderCompleted(reminders[0].id, true);
    const updatedReminders = await repo.listHealthReminders();
    expect(updatedReminders[0].isCompleted).toBe(true);

    const records = await repo.listRecords();
    const alerts = computeHealthAlerts(records, [], refDate);
    expect(alerts.activeTreatmentsCount).toBe(1);
    expect(alerts.endingSoonTreatmentsCount).toBe(1);
    expect(alerts.upcomingPreventionCount).toBe(1);
  });

  it("manages medicine kit stock, logs usage explicitly, and detects expiry/low stock", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueHealthRepository(store);
    const refDate = new Date("2026-12-10T12:00:00Z");

    const item = await repo.createMedicineItem({
      name: "Antiséptico tópico",
      quantity: 100,
      unit: "ml",
      lowStockThreshold: 25,
      expiresAt: "2026-12-25",
    });

    expect(getKitItemAlert(item, refDate)).toBe("expiring_soon");

    await expect(
      repo.recordMedicineUsage(item.id, 120, "2026-12-10")
    ).rejects.toBeInstanceOf(HealthValidationError);

    await repo.recordMedicineUsage(item.id, 80, "2026-12-10", null, "Curación");
    const updated = await repo.getMedicineItemById(item.id);
    expect(updated?.quantity).toBe(20);

    const logs = await repo.listMedicineUsage(item.id);
    expect(logs.length).toBe(1);
    expect(logs[0].quantityUsed).toBe(80);
  });
});
