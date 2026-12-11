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
  isDemoId,
  KeyValueFlockRepository,
  RepositoryValidationError,
  type KeyValueStore,
} from "../src/core/database/flockRepository";

class InMemoryStore implements KeyValueStore {
  private map = new Map<string, string>();
  async getItem(key: string): Promise<string | null> {
    return this.map.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.map.set(key, value);
  }
}

describe("FLOCK Phase 2: Coops, Groups, and Individual Hens", () => {
  it("creates, edits, persists across restart, and deletes coops with validation", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueFlockRepository(store);

    await expect(
      repo.createCoop({ name: "  ", capacity: 10, managementMode: "hybrid" })
    ).rejects.toMatchObject({ code: "COOP_NAME_REQUIRED" });

    await expect(
      repo.createCoop({ name: "Principal", capacity: 0, managementMode: "hybrid" })
    ).rejects.toMatchObject({ code: "COOP_CAPACITY_INVALID" });

    const coop = await repo.createCoop({
      name: "Gallinero Principal",
      capacity: 25,
      locationNote: "Huerto norte",
      managementMode: "group",
      notes: "Techo aislado",
    });

    await expect(
      repo.createCoop({
        name: "gallinero principal",
        capacity: 15,
        managementMode: "group",
      })
    ).rejects.toMatchObject({ code: "COOP_DUPLICATE_NAME" });

    const updated = await repo.updateCoop(coop.id, { capacity: 30 });
    expect(updated.capacity).toBe(30);

    // Simulate app restart with a fresh repository instance on the same store
    const repoAfterRestart = new KeyValueFlockRepository(store);
    const loaded = await repoAfterRestart.getCoopById(coop.id);
    expect(loaded?.name).toBe("Gallinero Principal");
    expect(loaded?.capacity).toBe(30);

    const history = await repoAfterRestart.listHistory({ coopId: coop.id });
    expect(history.length).toBe(2);

    await repoAfterRestart.deleteCoop(coop.id);
    expect(await repoAfterRestart.getCoopById(coop.id)).toBeNull();
  });

  it("manages groups, records losses, and enforces valid quantities", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueFlockRepository(store);
    const coop = await repo.createCoop({
      name: "Norte",
      capacity: 30,
      managementMode: "group",
    });

    const group = await repo.createGroup({
      coopId: coop.id,
      name: "Ponedoras",
      breed: "Isa Brown",
      birdCount: 15,
      purpose: "laying",
      acquiredAt: "2026-10-01",
    });

    await expect(
      repo.recordGroupLoss(group.id, 20, "illness")
    ).rejects.toBeInstanceOf(RepositoryValidationError);

    const afterLoss = await repo.recordGroupLoss(
      group.id,
      2,
      "predator",
      "Zorro"
    );
    expect(afterLoss.birdCount).toBe(13);

    const history = await repo.listHistory({ entityType: "group", entityId: group.id });
    expect(history.some((h) => h.eventType === "loss_recorded" && h.quantityDelta === -2)).toBe(
      true
    );
  });

  it("manages individual hens with unique ring codes and switches modes without data loss", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueFlockRepository(store);
    const coop = await repo.createCoop({
      name: "Mixto",
      capacity: 20,
      managementMode: "hybrid",
    });

    const group = await repo.createGroup({
      coopId: coop.id,
      name: "Lote A",
      breed: "Sussex",
      birdCount: 6,
      purpose: "dual",
      acquiredAt: "2026-09-01",
    });

    const hen = await repo.createHen({
      coopId: coop.id,
      groupId: group.id,
      ringCode: "AN-101",
      name: "Pinta",
      breed: "Sussex",
      sex: "female",
      status: "active",
      approxAgeMonths: 7,
    });

    await expect(
      repo.createHen({
        coopId: coop.id,
        ringCode: "an-101",
        breed: "Sussex",
        sex: "female",
        status: "active",
      })
    ).rejects.toMatchObject({ code: "HEN_DUPLICATE_RING" });

    // Switch mode: group -> individual -> hybrid -> group (must keep all records!)
    await repo.changeCoopMode(coop.id, "individual");
    await repo.changeCoopMode(coop.id, "group");
    await repo.changeCoopMode(coop.id, "hybrid");

    const groupsAfter = await repo.listGroups({ coopId: coop.id, includeDemo: false });
    const hensAfter = await repo.listHens({ coopId: coop.id, includeDemo: false });
    expect(groupsAfter.length).toBe(1);
    expect(hensAfter.length).toBe(1);
    expect(hensAfter[0].id).toBe(hen.id);

    const updatedHen = await repo.updateHen(hen.id, { status: "sick" });
    expect(updatedHen.status).toBe("sick");
  });

  it("never mixes demo records when includeDemo is false", async () => {
    const store = new InMemoryStore();
    const repo = new KeyValueFlockRepository(store);
    await repo.createCoop({
      name: "Real Coop",
      capacity: 12,
      managementMode: "hybrid",
    });

    const realOnly = await repo.listCoops(false);
    expect(realOnly.every((c) => !isDemoId(c.id))).toBe(true);
    expect(realOnly.length).toBe(1);

    const withDemo = await repo.listCoops(true);
    expect(withDemo.some((c) => isDemoId(c.id))).toBe(true);
    expect(withDemo.some((c) => !isDemoId(c.id))).toBe(true);
  });
});
