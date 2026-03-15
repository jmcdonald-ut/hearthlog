import { EntityTracker } from "./entity-tracker"
import { describe, expect, it } from "bun:test"

describe("EntityTracker", () => {
  it("creates and retrieves entity snapshots", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(1, "HERO_01", "Jaina", {
      CARDTYPE: "HERO",
      ZONE: "PLAY",
      CONTROLLER: "1",
      ATK: "0",
      HEALTH: "30",
    })

    const snapshot = tracker.snapshot(1)
    expect(snapshot.id).toBe(1)
    expect(snapshot.name).toBe("Jaina")
    expect(snapshot.cardId).toBe("HERO_01")
    expect(snapshot.zone).toBe("PLAY")
    expect(snapshot.cardType).toBe("HERO")
    expect(snapshot.controller).toBe(1)
    expect(snapshot.health).toBe(30)
    expect(snapshot.attack).toBe(0)
  })

  it("updates tags", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(1, "", "", { ZONE: "DECK" })

    tracker.updateTag(1, "ZONE", "HAND")
    expect(tracker.snapshot(1).zone).toBe("HAND")
  })

  it("reveals entity card info", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(40, "", "", { ZONE: "DECK", CONTROLLER: "2" })

    tracker.revealEntity(40, "VAC_521", {
      CARDTYPE: "MINION",
      ATK: "3",
      HEALTH: "3",
      COST: "3",
    })

    const snap = tracker.snapshot(40)
    expect(snap.cardId).toBe("VAC_521")
    expect(snap.cardType).toBe("MINION")
    expect(snap.attack).toBe(3)
    expect(snap.health).toBe(3)
    expect(snap.cost).toBe(3)
  })

  it("resolves refs by name", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(2, "", "Alice#1234", { CARDTYPE: "PLAYER" })

    const id = tracker.resolveRef({ kind: "name", name: "Alice#1234" })
    expect(id).toBe(2)
  })

  it("resolves refs by id", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(5, "", "", {})

    expect(tracker.resolveRef({ kind: "id", id: 5 })).toBe(5)
    expect(tracker.resolveRef({ kind: "id", id: 999 })).toBeNull()
  })

  it("resolves complex refs", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(12, "", "", { ZONE: "DECK" })

    const ref = {
      kind: "complex" as const,
      id: 12,
      name: "UNKNOWN ENTITY [cardType=INVALID]",
      zone: "DECK",
      cardId: "",
      player: 1,
    }
    expect(tracker.resolveRef(ref)).toBe(12)
  })

  it("returns null snapshot for unknown entity", () => {
    const tracker = new EntityTracker()
    const snap = tracker.snapshot(999)
    expect(snap.id).toBe(999)
    expect(snap.zone).toBe("UNKNOWN")
    expect(snap.cardType).toBe("UNKNOWN")
  })

  it("creates snapshot ref", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(10, "CS2_029", "Fireball", {})

    const ref = tracker.snapshotRef(10)
    expect(ref).toEqual({ id: 10, name: "Fireball", cardId: "CS2_029" })
  })

  it("finds entities by tag", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(1, "", "GameEntity", { CARDTYPE: "GAME" })
    tracker.createEntity(2, "", "Alice", { CARDTYPE: "PLAYER", PLAYER_ID: "1" })

    expect(tracker.findByTag("CARDTYPE", "GAME")).toBe(1)
    expect(tracker.findByTag("CARDTYPE", "NOTEXIST")).toBeNull()
  })

  it("gets player entity id", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(2, "", "Alice", {
      CARDTYPE: "PLAYER",
      PLAYER_ID: "1",
    })
    tracker.createEntity(3, "", "Bob", {
      CARDTYPE: "PLAYER",
      PLAYER_ID: "2",
    })

    expect(tracker.getPlayerEntityId(1)).toBe(2)
    expect(tracker.getPlayerEntityId(2)).toBe(3)
    expect(tracker.getPlayerEntityId(3)).toBeNull()
  })

  it("sets entity name and updates name index", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(5, "", "", {})
    tracker.setEntityName(5, "Fireball")

    expect(tracker.getName(5)).toBe("Fireball")
    expect(tracker.resolveRef({ kind: "name", name: "Fireball" })).toBe(5)
  })

  it("snapshots all entities", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(1, "", "A", { ZONE: "PLAY" })
    tracker.createEntity(2, "", "B", { ZONE: "HAND" })

    const all = tracker.snapshotAll()
    expect(Object.keys(all)).toHaveLength(2)
    expect(all[1].zone).toBe("PLAY")
    expect(all[2].zone).toBe("HAND")
  })

  it("handles exhausted flag", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(1, "", "", { EXHAUSTED: "1" })
    expect(tracker.snapshot(1).exhausted).toBe(true)

    tracker.updateTag(1, "EXHAUSTED", "0")
    expect(tracker.snapshot(1).exhausted).toBe(false)
  })

  it("handles damage tracking", () => {
    const tracker = new EntityTracker()
    tracker.createEntity(1, "HERO_01", "Jaina", {
      HEALTH: "30",
      DAMAGE: "0",
    })

    tracker.updateTag(1, "DAMAGE", "5")
    const snap = tracker.snapshot(1)
    expect(snap.health).toBe(30)
    expect(snap.damage).toBe(5)
  })
})
