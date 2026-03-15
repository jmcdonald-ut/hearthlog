import { EntityTracker } from "./entity-tracker"
import { EventProcessor } from "./event-processor"
import { parseEntityRef, tokenizeLine } from "./tokenizer"
import type { BlockChild, BlockNode, LogLine, ParsedEntityRef } from "./types"

import type { LiveGameState, LivePlayerState } from "@/tail/types"
import type { EntityRef, GameEvent } from "@/types"

// Block parser regexes (duplicated from block-parser.ts, which keeps them private)
const BLOCK_START_RE =
  /^BLOCK_START BlockType=(\S+) Entity=(.*?) EffectCardId=\S+ EffectIndex=[-\d]+ Target=(.*?) SubOption=[-\d]+(?:\s+TriggerKeyword=(\S+))?/
const BLOCK_END_RE = /^BLOCK_END$/
const TAG_CHANGE_RE = /^TAG_CHANGE Entity=(.*?) tag=(\S+) value=(.*?)$/
const FULL_ENTITY_RE = /^FULL_ENTITY - Creating ID=(\d+) CardID=(.*)$/
const SHOW_ENTITY_RE = /^SHOW_ENTITY - Updating Entity=(.*?) CardID=(\S+)$/
const TAG_LINE_RE = /^tag=(\S+) value=(.+)$/
const META_DATA_RE = /^META_DATA - Meta=(\S+) Data=(-?\d+) InfoCount=\d+$/
const GAME_ENTITY_RE = /^GameEntity EntityID=(\d+)$/
const PLAYER_RE = /^Player EntityID=(\d+) PlayerID=(\d+) GameAccountId=\[.*\]$/
const CREATE_GAME_RE = /^CREATE_GAME$/

// Metadata regexes (applied to tokenized payload)
const PLAYER_NAME_PAYLOAD_RE = /^PlayerID=(\d+), PlayerName=(.+)$/
const GAME_TYPE_PAYLOAD_RE = /^GameType=(\S+)$/
const FORMAT_TYPE_PAYLOAD_RE = /^FormatType=(\S+)$/

interface CreateGameState {
  gameEntityId: number
  gameEntityTags: Record<string, string>
  players: Array<{
    entityId: number
    playerId: number
    tags: Record<string, string>
  }>
  fullEntities: Array<{
    id: number
    cardId: string
    tags: Record<string, string>
  }>
}

type PendingEntity = {
  context: "cg" | "normal"
  headerIndent: number
  tags: Record<string, string>
  timestamp: string
} & (
  | { type: "game_entity"; id: number }
  | { type: "player"; entityId: number; playerId: number }
  | { type: "full_entity"; id: number; cardId: string }
  | { type: "show_entity"; entity: ParsedEntityRef; cardId: string }
)

export class StreamingParser {
  private tracker = new EntityTracker()
  private processor: EventProcessor
  private blockStack: BlockNode[] = []
  private metadata = {
    gameType: "",
    formatType: "",
    player1Name: "",
    player2Name: "",
  }
  private inCreateGame = false
  private cgState: CreateGameState | null = null
  private pendingEntity: PendingEntity | null = null
  private knownNames = new Set<string>()
  private onEvent: (event: GameEvent) => void
  private status: "waiting" | "in_game" | "game_over" = "waiting"
  private playerEntityMap = new Map<number, number>()

  constructor(onEvent: (event: GameEvent) => void) {
    this.onEvent = onEvent
    this.processor = new EventProcessor(this.tracker, this.metadata)
  }

  pushLine(rawLine: string): void {
    const token = tokenizeLine(rawLine)
    if (!token) return

    // Process metadata from DebugPrintGame lines
    if (token.source === "GameState" && token.method === "DebugPrintGame") {
      this.processMetadata(token.payload)
      return
    }

    // Process PTL lines for UNKNOWN HUMAN PLAYER resolution
    if (
      token.source === "PowerTaskList" &&
      token.method === "DebugPrintPower"
    ) {
      this.processPtlLine(token.payload)
      return
    }

    // Only process GameState.DebugPrintPower lines
    if (token.source !== "GameState" || token.method !== "DebugPrintPower")
      return

    // Handle tag collection for pending entity
    if (this.pendingEntity) {
      if (token.indent > this.pendingEntity.headerIndent) {
        const tagMatch = token.payload.match(TAG_LINE_RE)
        if (tagMatch) {
          this.pendingEntity.tags[tagMatch[1]] = tagMatch[2]
        }
        return
      }
      // Indent dropped, finalize
      this.finalizePendingEntity()
    }

    // CREATE_GAME mode
    if (this.inCreateGame) {
      this.processCgLine(token)
      return
    }

    // Normal processing
    this.processNormalLine(token)
  }

  getGameState(): LiveGameState {
    if (this.status === "waiting" || !this.playerEntityMap.size) {
      return {
        status: "waiting",
        players: null,
        currentTurn: 0,
        activePlayerId: null,
        gameType: "",
        formatType: "",
      }
    }

    const p1EntityId = this.tracker.getPlayerEntityId(1)
    const p2EntityId = this.tracker.getPlayerEntityId(2)

    const buildPlayerState = (playerId: number): LivePlayerState => {
      const playerEntityId = this.tracker.getPlayerEntityId(playerId)
      if (playerEntityId === null) {
        return {
          name: "",
          heroHealth: 0,
          heroArmor: 0,
          mana: 0,
          maxMana: 0,
          cardsInHand: 0,
          minionsOnBoard: 0,
          weaponEquipped: null,
        }
      }
      const heroId = parseInt(
        this.tracker.getTag(playerEntityId, "HERO_ENTITY") ?? "0",
        10,
      )
      const heroHealth = parseInt(
        this.tracker.getTag(heroId, "HEALTH") ?? "30",
        10,
      )
      const heroDamage = parseInt(
        this.tracker.getTag(heroId, "DAMAGE") ?? "0",
        10,
      )
      const heroArmor = parseInt(
        this.tracker.getTag(heroId, "ARMOR") ?? "0",
        10,
      )
      const resources = parseInt(
        this.tracker.getTag(playerEntityId, "RESOURCES") ?? "0",
        10,
      )
      const resourcesUsed = parseInt(
        this.tracker.getTag(playerEntityId, "RESOURCES_USED") ?? "0",
        10,
      )

      const allEntities = this.tracker.snapshotAll()
      let cardsInHand = 0
      let minionsOnBoard = 0
      let weaponEquipped: EntityRef | null = null

      for (const entity of Object.values(allEntities)) {
        if (entity.controller !== playerId) continue
        if (entity.zone === "HAND") cardsInHand++
        if (entity.zone === "PLAY" && entity.cardType === "MINION")
          minionsOnBoard++
        if (entity.zone === "PLAY" && entity.cardType === "WEAPON") {
          weaponEquipped = {
            id: entity.id,
            name: entity.name,
            cardId: entity.cardId,
          }
        }
      }

      const name =
        playerId === 1 ? this.metadata.player1Name : this.metadata.player2Name
      return {
        name,
        heroHealth: heroHealth - heroDamage,
        heroArmor,
        mana: resources - resourcesUsed,
        maxMana: resources,
        cardsInHand,
        minionsOnBoard,
        weaponEquipped,
      }
    }

    let activePlayerId: number | null = null
    if (
      p1EntityId !== null &&
      this.tracker.getTag(p1EntityId, "CURRENT_PLAYER") === "1"
    ) {
      activePlayerId = 1
    } else if (
      p2EntityId !== null &&
      this.tracker.getTag(p2EntityId, "CURRENT_PLAYER") === "1"
    ) {
      activePlayerId = 2
    }

    return {
      status: this.status,
      players: [buildPlayerState(1), buildPlayerState(2)],
      currentTurn: this.processor.turn,
      activePlayerId,
      gameType: this.metadata.gameType,
      formatType: this.metadata.formatType,
    }
  }

  reset(): void {
    this.tracker = new EntityTracker()
    this.blockStack = []
    this.metadata = {
      gameType: "",
      formatType: "",
      player1Name: "",
      player2Name: "",
    }
    this.inCreateGame = false
    this.cgState = null
    this.pendingEntity = null
    this.knownNames = new Set<string>()
    this.status = "waiting"
    this.playerEntityMap = new Map()
    this.processor = new EventProcessor(this.tracker, this.metadata)
  }

  private processMetadata(payload: string): void {
    let m: RegExpMatchArray | null

    m = payload.match(PLAYER_NAME_PAYLOAD_RE)
    if (m) {
      const playerId = parseInt(m[1], 10)
      const name = m[2]
      if (playerId === 1) this.metadata.player1Name = name
      else if (playerId === 2) this.metadata.player2Name = name

      const entityId = this.playerEntityMap.get(playerId)
      if (entityId !== undefined) {
        this.tracker.setEntityName(entityId, name)
      }

      this.tryResolveUnknownPlayer()
      return
    }

    m = payload.match(GAME_TYPE_PAYLOAD_RE)
    if (m) {
      this.metadata.gameType = m[1]
      return
    }

    m = payload.match(FORMAT_TYPE_PAYLOAD_RE)
    if (m) {
      this.metadata.formatType = m[1]
    }
  }

  private processPtlLine(payload: string): void {
    const m = payload.match(TAG_CHANGE_RE)
    if (m) {
      const entity = m[1]
      if (entity !== "UNKNOWN HUMAN PLAYER" && entity.includes("#")) {
        this.knownNames.add(entity)
        this.tryResolveUnknownPlayer()
      }
    }
  }

  private tryResolveUnknownPlayer(): void {
    if (this.metadata.player1Name === "UNKNOWN HUMAN PLAYER") {
      for (const name of this.knownNames) {
        if (name !== this.metadata.player2Name) {
          this.metadata.player1Name = name
          const entityId = this.playerEntityMap.get(1)
          if (entityId !== undefined) {
            this.tracker.setEntityName(entityId, name)
          }
          return
        }
      }
    }
    if (this.metadata.player2Name === "UNKNOWN HUMAN PLAYER") {
      for (const name of this.knownNames) {
        if (name !== this.metadata.player1Name) {
          this.metadata.player2Name = name
          const entityId = this.playerEntityMap.get(2)
          if (entityId !== undefined) {
            this.tracker.setEntityName(entityId, name)
          }
          return
        }
      }
    }
  }

  private processCgLine(token: LogLine): void {
    if (!this.cgState) return

    const geMatch = token.payload.match(GAME_ENTITY_RE)
    if (geMatch) {
      this.pendingEntity = {
        context: "cg",
        type: "game_entity",
        headerIndent: token.indent,
        id: parseInt(geMatch[1], 10),
        tags: {},
        timestamp: token.timestamp,
      }
      return
    }

    const plMatch = token.payload.match(PLAYER_RE)
    if (plMatch) {
      this.pendingEntity = {
        context: "cg",
        type: "player",
        headerIndent: token.indent,
        entityId: parseInt(plMatch[1], 10),
        playerId: parseInt(plMatch[2], 10),
        tags: {},
        timestamp: token.timestamp,
      }
      return
    }

    const fullMatch = token.payload.match(FULL_ENTITY_RE)
    if (fullMatch) {
      this.pendingEntity = {
        context: "cg",
        type: "full_entity",
        headerIndent: token.indent,
        id: parseInt(fullMatch[1], 10),
        cardId: fullMatch[2].trim(),
        tags: {},
        timestamp: token.timestamp,
      }
      return
    }

    // Not a CG pattern at root indent -> exit CG
    if (token.indent === 0) {
      this.exitCreateGame()
      this.processNormalLine(token)
    }
  }

  private exitCreateGame(): void {
    if (!this.cgState) return
    this.inCreateGame = false

    this.tracker.createEntity(this.cgState.gameEntityId, "", "GameEntity", {
      CARDTYPE: "GAME",
      ...this.cgState.gameEntityTags,
    })
    this.tracker.setEntityName(this.cgState.gameEntityId, "GameEntity")

    for (const p of this.cgState.players) {
      const name =
        p.playerId === 1 ? this.metadata.player1Name : this.metadata.player2Name
      this.tracker.createEntity(p.entityId, "", name, {
        CARDTYPE: "PLAYER",
        PLAYER_ID: String(p.playerId),
        ...p.tags,
      })
      if (name) {
        this.tracker.setEntityName(p.entityId, name)
      }
      this.playerEntityMap.set(p.playerId, p.entityId)
    }

    for (const fe of this.cgState.fullEntities) {
      this.tracker.createEntity(fe.id, fe.cardId, "", fe.tags)
    }

    this.processor.reset(this.tracker, this.metadata)
    this.status = "in_game"
    this.cgState = null
  }

  private finalizePendingEntity(): void {
    const pe = this.pendingEntity
    if (!pe) return
    this.pendingEntity = null

    if (pe.context === "cg") {
      if (!this.cgState) return
      switch (pe.type) {
        case "game_entity":
          this.cgState.gameEntityId = pe.id
          this.cgState.gameEntityTags = pe.tags
          break
        case "player":
          this.cgState.players.push({
            entityId: pe.entityId,
            playerId: pe.playerId,
            tags: pe.tags,
          })
          break
        case "full_entity":
          this.cgState.fullEntities.push({
            id: pe.id,
            cardId: pe.cardId,
            tags: pe.tags,
          })
          break
        case "show_entity":
          break
      }
    } else {
      let child: BlockChild | null = null
      switch (pe.type) {
        case "full_entity":
          child = {
            kind: "full_entity",
            id: pe.id,
            cardId: pe.cardId,
            tags: pe.tags,
            timestamp: pe.timestamp,
          }
          break
        case "show_entity":
          child = {
            kind: "show_entity",
            entity: pe.entity,
            cardId: pe.cardId,
            tags: pe.tags,
            timestamp: pe.timestamp,
          }
          break
        case "game_entity":
        case "player":
          break
      }
      if (child) this.emitChild(child)
    }
  }

  private emitChild(child: BlockChild): void {
    if (this.blockStack.length > 0) {
      this.blockStack[this.blockStack.length - 1].children.push(child)
    } else {
      const events = this.processor.processChild(child)
      for (const event of events) {
        if (event.type === "game_end") this.status = "game_over"
        this.onEvent(event)
      }
    }
  }

  private processNormalLine(token: LogLine): void {
    const payload = token.payload

    // CREATE_GAME
    if (CREATE_GAME_RE.test(payload)) {
      if (this.status === "in_game" || this.status === "game_over") {
        this.reset()
      }
      this.inCreateGame = true
      this.cgState = {
        gameEntityId: 0,
        gameEntityTags: {},
        players: [],
        fullEntities: [],
      }
      return
    }

    // BLOCK_START
    const blockMatch = payload.match(BLOCK_START_RE)
    if (blockMatch) {
      const [, blockType, entityStr, targetStr, triggerKeyword] = blockMatch
      const block: BlockNode = {
        blockType,
        entity:
          entityStr && entityStr !== "0" ? parseEntityRef(entityStr) : null,
        target:
          targetStr && targetStr !== "0" ? parseEntityRef(targetStr) : null,
        triggerKeyword: triggerKeyword ?? "TAG_NOT_SET",
        timestamp: token.timestamp,
        children: [],
      }
      this.blockStack.push(block)
      return
    }

    // BLOCK_END
    if (BLOCK_END_RE.test(payload)) {
      const block = this.blockStack.pop()
      if (block) {
        if (this.blockStack.length > 0) {
          this.blockStack[this.blockStack.length - 1].children.push({
            kind: "block",
            block,
          })
        } else {
          const events = this.processor.processChild({
            kind: "block",
            block,
          })
          for (const event of events) {
            if (event.type === "game_end") this.status = "game_over"
            this.onEvent(event)
          }
        }
      }
      return
    }

    // TAG_CHANGE
    const tagMatch = payload.match(TAG_CHANGE_RE)
    if (tagMatch) {
      const [, entityStr, tag, value] = tagMatch
      const child: BlockChild = {
        kind: "tag_change",
        entity: parseEntityRef(entityStr),
        tag,
        value,
        timestamp: token.timestamp,
      }

      // Collect known names from PLAYSTATE changes
      if (
        tag === "PLAYSTATE" &&
        (value === "WON" || value === "LOST" || value === "CONCEDED")
      ) {
        if (entityStr.includes("#")) {
          this.knownNames.add(entityStr)
          this.tryResolveUnknownPlayer()
        }
      }

      this.emitChild(child)
      return
    }

    // FULL_ENTITY
    const fullMatch = payload.match(FULL_ENTITY_RE)
    if (fullMatch) {
      this.pendingEntity = {
        context: "normal",
        type: "full_entity",
        headerIndent: token.indent,
        id: parseInt(fullMatch[1], 10),
        cardId: fullMatch[2].trim(),
        tags: {},
        timestamp: token.timestamp,
      }
      return
    }

    // SHOW_ENTITY
    const showMatch = payload.match(SHOW_ENTITY_RE)
    if (showMatch) {
      this.pendingEntity = {
        context: "normal",
        type: "show_entity",
        headerIndent: token.indent,
        entity: parseEntityRef(showMatch[1]),
        cardId: showMatch[2],
        tags: {},
        timestamp: token.timestamp,
      }
      return
    }

    // META_DATA
    const metaMatch = payload.match(META_DATA_RE)
    if (metaMatch) {
      const [, meta, data] = metaMatch
      this.emitChild({
        kind: "meta_data",
        meta,
        data: parseInt(data, 10),
        timestamp: token.timestamp,
      })
    }
  }
}
