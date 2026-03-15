import type { ParseResult } from "./block-parser"
import type { EntityTracker } from "./entity-tracker"
import type { BlockChild, BlockNode } from "./types"

import type {
  AttackEvent,
  CardDrawnEvent,
  CardPlayedEvent,
  EntityDiedEvent,
  EntityRef,
  GameEndEvent,
  GameEvent,
  GameStartEvent,
  HeroPowerUsedEvent,
  PlayerInfo,
  TurnStartEvent,
} from "@/types"

export interface GameMetadata {
  gameType: string
  formatType: string
  player1Name: string
  player2Name: string
}

export function extractEvents(
  parseResult: ParseResult,
  tracker: EntityTracker,
  metadata: GameMetadata,
): GameEvent[] {
  const events: GameEvent[] = []
  let currentTurn = 0
  let localPlayerId: number | null = null
  let gameStartEmitted = false
  const concededEntities = new Set<number>()

  // Process root children and blocks for state changes
  const allChildren = parseResult.rootChildren

  for (const child of allChildren) {
    if (child.kind === "tag_change") {
      // Turn tracking
      if (child.tag === "TURN") {
        const entityId = tracker.resolveRef(child.entity)
        const gameEntityId = tracker.findByTag("CARDTYPE", "GAME")
        if (entityId !== null && entityId === gameEntityId) {
          currentTurn = parseInt(child.value, 10)
        }
      }

      // Emit GameStart when we hit STEP=MAIN_READY (after FIRST_PLAYER is set)
      if (child.tag === "STEP" && child.value === "MAIN_READY") {
        if (!gameStartEmitted) {
          const gameStart = buildGameStartEvent(tracker, metadata)
          if (gameStart) events.push(gameStart)
          gameStartEmitted = true
        }
        const turnEvent = buildTurnStartEvent(
          tracker,
          currentTurn,
          child.timestamp,
        )
        if (turnEvent) events.push(turnEvent)
      }

      // Game end: PLAYSTATE = WON/LOST/CONCEDED
      if (child.tag === "PLAYSTATE") {
        handlePlaystate(child, tracker, currentTurn, events, concededEntities)
      }

      // Apply tag change to entity tracker
      applyTagChange(child, tracker)
    } else if (child.kind === "block") {
      processBlock(child.block, tracker, currentTurn, events)
      // Check for sub-level tag changes we need to apply
      applyBlockTagChanges(child.block, tracker)
    } else if (child.kind === "full_entity") {
      tracker.createEntity(child.id, child.cardId, "", child.tags)
    } else if (child.kind === "show_entity") {
      const entityId = tracker.resolveRef(child.entity)
      if (entityId !== null) {
        tracker.revealEntity(entityId, child.cardId, child.tags)

        // Local player detection: during initial deal, SHOW_ENTITY reveals
        // are for the local player's cards
        if (localPlayerId === null) {
          const controller = child.tags["CONTROLLER"]
          const zone = child.tags["ZONE"]
          if (controller && zone === "HAND" && child.cardId) {
            localPlayerId = parseInt(controller, 10)
          }
        }
      }
    }
  }

  return events
}

function buildGameStartEvent(
  tracker: EntityTracker,
  metadata: GameMetadata,
): GameStartEvent | null {
  const p1EntityId = tracker.getPlayerEntityId(1)
  const p2EntityId = tracker.getPlayerEntityId(2)
  if (p1EntityId === null || p2EntityId === null) return null

  const p1HeroId = parseInt(
    tracker.getTag(p1EntityId, "HERO_ENTITY") ?? "0",
    10,
  )
  const p2HeroId = parseInt(
    tracker.getTag(p2EntityId, "HERO_ENTITY") ?? "0",
    10,
  )

  const p1First = tracker.getTag(p1EntityId, "FIRST_PLAYER") === "1"
  const p2First = tracker.getTag(p2EntityId, "FIRST_PLAYER") === "1"

  const p1HeroPower = findHeroPower(tracker, 1)
  const p2HeroPower = findHeroPower(tracker, 2)

  const player1: PlayerInfo = {
    playerId: 1,
    entityId: p1EntityId,
    name: metadata.player1Name,
    heroEntity: tracker.snapshotRef(p1HeroId),
    heroPowerEntity: p1HeroPower
      ? tracker.snapshotRef(p1HeroPower)
      : { id: 0, name: "", cardId: "" },
    goesFirst: p1First,
  }

  const player2: PlayerInfo = {
    playerId: 2,
    entityId: p2EntityId,
    name: metadata.player2Name,
    heroEntity: tracker.snapshotRef(p2HeroId),
    heroPowerEntity: p2HeroPower
      ? tracker.snapshotRef(p2HeroPower)
      : { id: 0, name: "", cardId: "" },
    goesFirst: p2First,
  }

  return {
    type: "game_start",
    timestamp: "",
    turn: 0,
    players: [player1, player2],
    gameType: metadata.gameType,
    formatType: metadata.formatType,
  }
}

function findHeroPower(
  tracker: EntityTracker,
  controller: number,
): number | null {
  // Look through entities for HERO_POWER with matching controller
  for (let id = 1; id < 200; id++) {
    if (
      tracker.getTag(id, "CARDTYPE") === "HERO_POWER" &&
      tracker.getTag(id, "CONTROLLER") === String(controller)
    ) {
      return id
    }
  }
  return null
}

function buildTurnStartEvent(
  tracker: EntityTracker,
  turnNumber: number,
  timestamp: string,
): TurnStartEvent | null {
  // Find current player
  const p1EntityId = tracker.getPlayerEntityId(1)
  const p2EntityId = tracker.getPlayerEntityId(2)
  if (p1EntityId === null || p2EntityId === null) return null

  const p1Current = tracker.getTag(p1EntityId, "CURRENT_PLAYER") === "1"
  const activePlayerEntityId = p1Current ? p1EntityId : p2EntityId
  const mana =
    parseInt(tracker.getTag(activePlayerEntityId, "RESOURCES") ?? "0", 10) || 0

  return {
    type: "turn_start",
    timestamp,
    turn: turnNumber,
    turnNumber,
    activePlayer: tracker.snapshotRef(activePlayerEntityId),
    mana: mana || Math.min(Math.ceil(turnNumber / 2), 10),
  }
}

function processBlock(
  block: BlockNode,
  tracker: EntityTracker,
  turn: number,
  events: GameEvent[],
): void {
  switch (block.blockType) {
    case "PLAY":
      handlePlayBlock(block, tracker, turn, events)
      break
    case "ATTACK":
      handleAttackBlock(block, tracker, turn, events)
      break
    case "DEATHS":
      handleDeathsBlock(block, tracker, turn, events)
      break
    case "TRIGGER":
      handleTriggerBlock(block, tracker, turn, events)
      break
  }

  // Process nested blocks
  for (const child of block.children) {
    if (child.kind === "block") {
      processBlock(child.block, tracker, turn, events)
    }
  }
}

function handlePlayBlock(
  block: BlockNode,
  tracker: EntityTracker,
  turn: number,
  events: GameEvent[],
): void {
  if (!block.entity) return
  const entityId = tracker.resolveRef(block.entity)
  if (entityId === null) return

  const cardType = tracker.getTag(entityId, "CARDTYPE")

  // Hero power usage
  if (cardType === "HERO_POWER") {
    const controllerId = parseInt(
      tracker.getTag(entityId, "CONTROLLER") ?? "0",
      10,
    )
    const playerEntityId = tracker.getPlayerEntityId(controllerId)
    const targetRef = resolveTarget(block, tracker)

    const event: HeroPowerUsedEvent = {
      type: "hero_power_used",
      timestamp: block.timestamp,
      turn,
      player:
        playerEntityId !== null
          ? tracker.snapshotRef(playerEntityId)
          : { id: 0, name: "", cardId: "" },
      heroPower: tracker.snapshotRef(entityId),
      target: targetRef,
    }
    events.push(event)
    return
  }

  // Card played
  const controllerId = parseInt(
    tracker.getTag(entityId, "CONTROLLER") ?? "0",
    10,
  )
  const playerEntityId = tracker.getPlayerEntityId(controllerId)
  const cost = parseInt(tracker.getTag(entityId, "COST") ?? "0", 10) || 0
  const targetRef = resolveTarget(block, tracker)

  const event: CardPlayedEvent = {
    type: "card_played",
    timestamp: block.timestamp,
    turn,
    player:
      playerEntityId !== null
        ? tracker.snapshotRef(playerEntityId)
        : { id: 0, name: "", cardId: "" },
    card: tracker.snapshotRef(entityId),
    manaCost: cost,
    target: targetRef,
  }
  events.push(event)
}

function handleAttackBlock(
  block: BlockNode,
  tracker: EntityTracker,
  turn: number,
  events: GameEvent[],
): void {
  if (!block.entity || !block.target) return
  const attackerId = tracker.resolveRef(block.entity)
  const defenderId = tracker.resolveRef(block.target)
  if (attackerId === null || defenderId === null) return

  // Collect damage from PREDAMAGE/DAMAGE tags within the block
  let attackerDamage = 0
  let defenderDamage = 0

  for (const child of block.children) {
    if (child.kind === "meta_data" && child.meta === "DAMAGE") {
      // First DAMAGE meta is for defender, second for attacker
      if (defenderDamage === 0) {
        defenderDamage = child.data
      } else {
        attackerDamage = child.data
      }
    }
  }

  const event: AttackEvent = {
    type: "attack",
    timestamp: block.timestamp,
    turn,
    attacker: tracker.snapshotRef(attackerId),
    defender: tracker.snapshotRef(defenderId),
    attackerDamage,
    defenderDamage,
  }
  events.push(event)
}

function handleDeathsBlock(
  block: BlockNode,
  tracker: EntityTracker,
  turn: number,
  events: GameEvent[],
): void {
  // Look for ZONE transitions to GRAVEYARD within this block
  for (const child of block.children) {
    if (
      child.kind === "tag_change" &&
      child.tag === "ZONE" &&
      child.value === "GRAVEYARD"
    ) {
      const entityId = tracker.resolveRef(child.entity)
      if (entityId === null) continue

      const lastAffectedBy = tracker.getTag(entityId, "LAST_AFFECTED_BY")
      let killedBy: EntityRef | null = null
      if (lastAffectedBy) {
        const killerId = parseInt(lastAffectedBy, 10)
        if (killerId > 0) {
          killedBy = tracker.snapshotRef(killerId)
        }
      }

      const event: EntityDiedEvent = {
        type: "entity_died",
        timestamp: child.timestamp,
        turn,
        entity: tracker.snapshotRef(entityId),
        killedBy,
      }
      events.push(event)
    }
  }
}

function handleTriggerBlock(
  block: BlockNode,
  tracker: EntityTracker,
  turn: number,
  events: GameEvent[],
): void {
  // Card draws: look for SHOW_ENTITY or zone transitions DECK→HAND
  for (const child of block.children) {
    if (child.kind === "show_entity") {
      const entityId = tracker.resolveRef(child.entity)
      if (entityId !== null) {
        tracker.revealEntity(entityId, child.cardId, child.tags)
        const zone = child.tags["ZONE"]
        if (zone === "HAND") {
          const controllerId = parseInt(
            child.tags["CONTROLLER"] ??
              tracker.getTag(entityId, "CONTROLLER") ??
              "0",
            10,
          )
          const playerEntityId = tracker.getPlayerEntityId(controllerId)
          const event: CardDrawnEvent = {
            type: "card_drawn",
            timestamp: child.timestamp,
            turn,
            player:
              playerEntityId !== null
                ? tracker.snapshotRef(playerEntityId)
                : { id: 0, name: "", cardId: "" },
            card: tracker.snapshotRef(entityId),
          }
          events.push(event)
        }
      }
    } else if (
      child.kind === "tag_change" &&
      child.tag === "ZONE" &&
      child.value === "HAND"
    ) {
      const entityId = tracker.resolveRef(child.entity)
      if (entityId !== null) {
        const prevZone = tracker.getTag(entityId, "ZONE")
        if (prevZone === "DECK") {
          const controllerId = parseInt(
            tracker.getTag(entityId, "CONTROLLER") ?? "0",
            10,
          )
          const playerEntityId = tracker.getPlayerEntityId(controllerId)
          const event: CardDrawnEvent = {
            type: "card_drawn",
            timestamp: child.timestamp,
            turn,
            player:
              playerEntityId !== null
                ? tracker.snapshotRef(playerEntityId)
                : { id: 0, name: "", cardId: "" },
            card: tracker.snapshotRef(entityId),
          }
          events.push(event)
        }
      }
    }
  }
}

function handlePlaystate(
  child: BlockChild,
  tracker: EntityTracker,
  turn: number,
  events: GameEvent[],
  concededEntities: Set<number>,
): void {
  if (child.kind !== "tag_change") return

  if (child.value === "CONCEDED") {
    const entityId = tracker.resolveRef(child.entity)
    if (entityId !== null) {
      concededEntities.add(entityId)
    }
  } else if (child.value === "WON") {
    const winnerId = tracker.resolveRef(child.entity)
    if (winnerId === null) return

    // Find the loser
    const p1Id = tracker.getPlayerEntityId(1)
    const p2Id = tracker.getPlayerEntityId(2)
    const loserId = winnerId === p1Id ? p2Id : p1Id
    if (loserId === null) return

    // Check if already emitted a game_end
    if (events.some((e) => e.type === "game_end")) return

    const event: GameEndEvent = {
      type: "game_end",
      timestamp: child.timestamp,
      turn,
      winner: tracker.snapshotRef(winnerId),
      loser: tracker.snapshotRef(loserId),
      conceded: concededEntities.has(loserId),
    }
    events.push(event)
  }
}

function resolveTarget(
  block: BlockNode,
  tracker: EntityTracker,
): EntityRef | null {
  if (!block.target) return null
  const targetId = tracker.resolveRef(block.target)
  if (targetId === null) return null
  return tracker.snapshotRef(targetId)
}

function applyTagChange(child: BlockChild, tracker: EntityTracker): void {
  if (child.kind !== "tag_change") return
  const entityId = tracker.resolveRef(child.entity)
  if (entityId !== null) {
    tracker.updateTag(entityId, child.tag, child.value)
  }
}

function applyBlockTagChanges(block: BlockNode, tracker: EntityTracker): void {
  for (const child of block.children) {
    if (child.kind === "tag_change") {
      applyTagChange(child, tracker)
    } else if (child.kind === "full_entity") {
      tracker.createEntity(child.id, child.cardId, "", child.tags)
    } else if (child.kind === "show_entity") {
      const entityId = tracker.resolveRef(child.entity)
      if (entityId !== null) {
        tracker.revealEntity(entityId, child.cardId, child.tags)
      }
    } else if (child.kind === "block") {
      applyBlockTagChanges(child.block, tracker)
    }
  }
}
