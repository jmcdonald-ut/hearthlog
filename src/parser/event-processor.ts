import type { EntityTracker } from "./entity-tracker"
import {
  applyBlockTagChanges,
  applyTagChange,
  buildGameStartEvent,
  buildTurnStartEvent,
  processBlock,
} from "./event-extractor"
import type { GameMetadata } from "./event-extractor"
import type { BlockChild } from "./types"

import type { GameEvent } from "@/types"

export class EventProcessor {
  private currentTurn = 0
  private localPlayerId: number | null = null
  private gameStartEmitted = false
  private gameEndEmitted = false
  private concededEntities = new Set<number>()

  constructor(
    private tracker: EntityTracker,
    private metadata: GameMetadata,
  ) {}

  processChild(child: BlockChild): GameEvent[] {
    const events: GameEvent[] = []

    if (child.kind === "tag_change") {
      // Turn tracking
      if (child.tag === "TURN") {
        const entityId = this.tracker.resolveRef(child.entity)
        const gameEntityId = this.tracker.findByTag("CARDTYPE", "GAME")
        if (entityId !== null && entityId === gameEntityId) {
          this.currentTurn = parseInt(child.value, 10)
        }
      }

      // Emit GameStart when we hit STEP=MAIN_READY (after FIRST_PLAYER is set)
      if (child.tag === "STEP" && child.value === "MAIN_READY") {
        if (!this.gameStartEmitted) {
          const gameStart = buildGameStartEvent(this.tracker, this.metadata)
          if (gameStart) events.push(gameStart)
          this.gameStartEmitted = true
        }
        const turnEvent = buildTurnStartEvent(
          this.tracker,
          this.currentTurn,
          child.timestamp,
        )
        if (turnEvent) events.push(turnEvent)
      }

      // Game end: PLAYSTATE = WON/LOST/CONCEDED
      if (child.tag === "PLAYSTATE") {
        if (child.value === "CONCEDED") {
          const entityId = this.tracker.resolveRef(child.entity)
          if (entityId !== null) {
            this.concededEntities.add(entityId)
          }
        } else if (child.value === "WON") {
          if (!this.gameEndEmitted) {
            const winnerId = this.tracker.resolveRef(child.entity)
            if (winnerId !== null) {
              const p1Id = this.tracker.getPlayerEntityId(1)
              const p2Id = this.tracker.getPlayerEntityId(2)
              const loserId = winnerId === p1Id ? p2Id : p1Id
              if (loserId !== null) {
                events.push({
                  type: "game_end",
                  timestamp: child.timestamp,
                  turn: this.currentTurn,
                  winner: this.tracker.snapshotRef(winnerId),
                  loser: this.tracker.snapshotRef(loserId),
                  conceded: this.concededEntities.has(loserId),
                })
                this.gameEndEmitted = true
              }
            }
          }
        }
      }

      // Apply tag change to entity tracker
      applyTagChange(child, this.tracker)
    } else if (child.kind === "block") {
      processBlock(child.block, this.tracker, this.currentTurn, events)
      applyBlockTagChanges(child.block, this.tracker)
    } else if (child.kind === "full_entity") {
      this.tracker.createEntity(child.id, child.cardId, "", child.tags)
    } else if (child.kind === "show_entity") {
      const entityId = this.tracker.resolveRef(child.entity)
      if (entityId !== null) {
        this.tracker.revealEntity(entityId, child.cardId, child.tags)

        // Local player detection: during initial deal, SHOW_ENTITY reveals
        // are for the local player's cards
        if (this.localPlayerId === null) {
          const controller = child.tags["CONTROLLER"]
          const zone = child.tags["ZONE"]
          if (controller && zone === "HAND" && child.cardId) {
            this.localPlayerId = parseInt(controller, 10)
          }
        }
      }
    }

    return events
  }

  reset(tracker: EntityTracker, metadata: GameMetadata): void {
    this.tracker = tracker
    this.metadata = metadata
    this.currentTurn = 0
    this.localPlayerId = null
    this.gameStartEmitted = false
    this.gameEndEmitted = false
    this.concededEntities = new Set<number>()
  }

  get turn(): number {
    return this.currentTurn
  }
}

export function extractEvents(
  parseResult: { rootChildren: BlockChild[] },
  tracker: EntityTracker,
  metadata: GameMetadata,
): GameEvent[] {
  const processor = new EventProcessor(tracker, metadata)
  return parseResult.rootChildren.flatMap((c) => processor.processChild(c))
}
