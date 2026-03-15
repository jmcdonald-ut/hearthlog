import { EntityTracker } from "./entity-tracker"
import { EventProcessor, extractEvents } from "./event-processor"
import type { BlockChild } from "./types"
import { describe, expect, it } from "bun:test"

function makeTracker(): EntityTracker {
  const tracker = new EntityTracker()
  tracker.createEntity(1, "", "GameEntity", { CARDTYPE: "GAME", ZONE: "PLAY" })
  tracker.setEntityName(1, "GameEntity")
  tracker.createEntity(2, "", "Alice#1234", {
    CARDTYPE: "PLAYER",
    PLAYER_ID: "1",
    HERO_ENTITY: "68",
    ZONE: "PLAY",
  })
  tracker.setEntityName(2, "Alice#1234")
  tracker.createEntity(3, "", "Bob#5678", {
    CARDTYPE: "PLAYER",
    PLAYER_ID: "2",
    HERO_ENTITY: "70",
    ZONE: "PLAY",
  })
  tracker.setEntityName(3, "Bob#5678")
  tracker.createEntity(68, "HERO_09ai", "", {
    CARDTYPE: "HERO",
    ZONE: "PLAY",
    CONTROLLER: "1",
    HEALTH: "30",
  })
  tracker.createEntity(69, "CS1h_001", "", {
    CARDTYPE: "HERO_POWER",
    ZONE: "PLAY",
    CONTROLLER: "1",
  })
  tracker.createEntity(70, "HERO_02a", "", {
    CARDTYPE: "HERO",
    ZONE: "PLAY",
    CONTROLLER: "2",
    HEALTH: "30",
  })
  tracker.createEntity(71, "CS1h_002", "", {
    CARDTYPE: "HERO_POWER",
    ZONE: "PLAY",
    CONTROLLER: "2",
  })
  return tracker
}

const metadata = {
  gameType: "GT_RANKED",
  formatType: "FT_STANDARD",
  player1Name: "Alice#1234",
  player2Name: "Bob#5678",
}

describe("EventProcessor", () => {
  it("emits game_start on STEP=MAIN_READY", () => {
    const tracker = makeTracker()
    const proc = new EventProcessor(tracker, metadata)

    // Set FIRST_PLAYER
    proc.processChild({
      kind: "tag_change",
      entity: { kind: "id", id: 2 },
      tag: "FIRST_PLAYER",
      value: "1",
      timestamp: "14:28:12",
    })

    // Set turn
    proc.processChild({
      kind: "tag_change",
      entity: { kind: "name", name: "GameEntity" },
      tag: "TURN",
      value: "1",
      timestamp: "14:28:12",
    })

    // Trigger game start
    const events = proc.processChild({
      kind: "tag_change",
      entity: { kind: "name", name: "GameEntity" },
      tag: "STEP",
      value: "MAIN_READY",
      timestamp: "14:28:12",
    })

    expect(events.length).toBeGreaterThanOrEqual(1)
    expect(events[0].type).toBe("game_start")
  })

  it("emits game_end on PLAYSTATE=WON", () => {
    const tracker = makeTracker()
    const proc = new EventProcessor(tracker, metadata)

    const events = proc.processChild({
      kind: "tag_change",
      entity: { kind: "name", name: "Alice#1234" },
      tag: "PLAYSTATE",
      value: "WON",
      timestamp: "14:36:10",
    })

    expect(events).toHaveLength(1)
    expect(events[0].type).toBe("game_end")
    if (events[0].type === "game_end") {
      expect(events[0].winner.name).toBe("Alice#1234")
      expect(events[0].loser.name).toBe("Bob#5678")
      expect(events[0].conceded).toBe(false)
    }
  })

  it("emits game_end with conceded flag", () => {
    const tracker = makeTracker()
    const proc = new EventProcessor(tracker, metadata)

    // Concede first
    proc.processChild({
      kind: "tag_change",
      entity: { kind: "name", name: "Bob#5678" },
      tag: "PLAYSTATE",
      value: "CONCEDED",
      timestamp: "14:36:10",
    })

    const events = proc.processChild({
      kind: "tag_change",
      entity: { kind: "name", name: "Alice#1234" },
      tag: "PLAYSTATE",
      value: "WON",
      timestamp: "14:36:10",
    })

    expect(events).toHaveLength(1)
    if (events[0].type === "game_end") {
      expect(events[0].conceded).toBe(true)
    }
  })

  it("does not emit duplicate game_end", () => {
    const tracker = makeTracker()
    const proc = new EventProcessor(tracker, metadata)

    proc.processChild({
      kind: "tag_change",
      entity: { kind: "name", name: "Alice#1234" },
      tag: "PLAYSTATE",
      value: "WON",
      timestamp: "14:36:10",
    })

    const events2 = proc.processChild({
      kind: "tag_change",
      entity: { kind: "name", name: "Alice#1234" },
      tag: "PLAYSTATE",
      value: "WON",
      timestamp: "14:36:10",
    })

    expect(events2).toHaveLength(0)
  })

  it("tracks turn number", () => {
    const tracker = makeTracker()
    const proc = new EventProcessor(tracker, metadata)

    proc.processChild({
      kind: "tag_change",
      entity: { kind: "name", name: "GameEntity" },
      tag: "TURN",
      value: "3",
      timestamp: "14:28:12",
    })

    expect(proc.turn).toBe(3)
  })

  it("creates entity from full_entity child", () => {
    const tracker = makeTracker()
    const proc = new EventProcessor(tracker, metadata)

    proc.processChild({
      kind: "full_entity",
      id: 99,
      cardId: "CS2_234",
      tags: { ZONE: "HAND", CONTROLLER: "1", CARDTYPE: "SPELL" },
      timestamp: "14:29:07",
    })

    const snapshot = tracker.snapshot(99)
    expect(snapshot.cardId).toBe("CS2_234")
    expect(snapshot.zone).toBe("HAND")
  })

  it("tracks TURN tag changes inside blocks", () => {
    const tracker = makeTracker()
    const proc = new EventProcessor(tracker, metadata)

    // TURN change inside a TRIGGER block (common in real logs)
    proc.processChild({
      kind: "block",
      block: {
        blockType: "TRIGGER",
        entity: { kind: "name", name: "GameEntity" },
        target: null,
        triggerKeyword: "TAG_NOT_SET",
        timestamp: "14:28:12",
        children: [
          {
            kind: "tag_change",
            entity: { kind: "name", name: "GameEntity" },
            tag: "TURN",
            value: "7",
            timestamp: "14:28:12",
          },
        ],
      },
    })

    expect(proc.turn).toBe(7)
  })

  it("detects game_end from PLAYSTATE inside blocks", () => {
    const tracker = makeTracker()
    const proc = new EventProcessor(tracker, metadata)

    const events = proc.processChild({
      kind: "block",
      block: {
        blockType: "TRIGGER",
        entity: { kind: "name", name: "GameEntity" },
        target: null,
        triggerKeyword: "TAG_NOT_SET",
        timestamp: "14:36:10",
        children: [
          {
            kind: "tag_change",
            entity: { kind: "name", name: "Alice#1234" },
            tag: "PLAYSTATE",
            value: "WON",
            timestamp: "14:36:10",
          },
        ],
      },
    })

    expect(events).toHaveLength(1)
    expect(events[0].type).toBe("game_end")
    if (events[0].type === "game_end") {
      expect(events[0].winner.name).toBe("Alice#1234")
    }
  })

  it("reset clears state", () => {
    const tracker = makeTracker()
    const proc = new EventProcessor(tracker, metadata)

    proc.processChild({
      kind: "tag_change",
      entity: { kind: "name", name: "GameEntity" },
      tag: "TURN",
      value: "5",
      timestamp: "14:28:12",
    })

    const tracker2 = makeTracker()
    proc.reset(tracker2, metadata)
    expect(proc.turn).toBe(0)
  })
})

describe("extractEvents (via EventProcessor)", () => {
  it("processes all root children", () => {
    const tracker = makeTracker()
    const rootChildren: BlockChild[] = [
      {
        kind: "tag_change",
        entity: { kind: "id", id: 2 },
        tag: "FIRST_PLAYER",
        value: "1",
        timestamp: "14:28:12",
      },
      {
        kind: "tag_change",
        entity: { kind: "id", id: 2 },
        tag: "CURRENT_PLAYER",
        value: "1",
        timestamp: "14:28:12",
      },
      {
        kind: "tag_change",
        entity: { kind: "name", name: "GameEntity" },
        tag: "TURN",
        value: "1",
        timestamp: "14:28:12",
      },
      {
        kind: "tag_change",
        entity: { kind: "name", name: "GameEntity" },
        tag: "STEP",
        value: "MAIN_READY",
        timestamp: "14:28:12",
      },
    ]

    const { events } = extractEvents({ rootChildren }, tracker, metadata)
    expect(events.some((e) => e.type === "game_start")).toBe(true)
    expect(events.some((e) => e.type === "turn_start")).toBe(true)
  })
})
