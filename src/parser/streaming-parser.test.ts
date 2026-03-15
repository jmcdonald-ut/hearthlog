import { StreamingParser } from "./streaming-parser"
import { describe, expect, it } from "bun:test"

import type { GameEvent } from "@/types"

// Same header used in event-extractor tests, split into individual lines
const GAME_LINES = [
  `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     GameEntity EntityID=1`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=GAME`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ZONE value=PLAY`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ENTITY_ID value=1`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     Player EntityID=2 PlayerID=1 GameAccountId=[hi=123 lo=456]`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CONTROLLER value=1`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=PLAYER`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=PLAYER_ID value=1`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=HERO_ENTITY value=68`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ZONE value=PLAY`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ENTITY_ID value=2`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     Player EntityID=3 PlayerID=2 GameAccountId=[hi=123 lo=789]`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CONTROLLER value=2`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=PLAYER`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=PLAYER_ID value=2`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=HERO_ENTITY value=70`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ZONE value=PLAY`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ENTITY_ID value=3`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=68 CardID=HERO_09ai`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=30`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=69 CardID=CS1h_001`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO_POWER`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=70 CardID=HERO_02a`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=30`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=71 CardID=CS1h_002`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO_POWER`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2`,
]

// Metadata lines must come before STEP=MAIN_READY (which triggers game_start).
// In real logs, DebugPrintGame lines appear early in the game.
const SETUP_LINES = [
  `D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED`,
  `D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD`,
  `D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234`,
  `D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=FIRST_PLAYER value=1`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=CURRENT_PLAYER value=1`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=1 tag=TURN value=1`,
  `D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=GameEntity tag=STEP value=MAIN_READY`,
]

const GAME_END_LINES = [
  `D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST`,
  `D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`,
]

function feedLines(parser: StreamingParser, lines: string[]): void {
  for (const line of lines) {
    parser.pushLine(line)
  }
}

describe("StreamingParser", () => {
  it("emits game_start and turn_start events", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [...GAME_LINES, ...SETUP_LINES])

    expect(events.some((e) => e.type === "game_start")).toBe(true)
    expect(events.some((e) => e.type === "turn_start")).toBe(true)

    const gameStart = events.find((e) => e.type === "game_start")
    if (gameStart?.type === "game_start") {
      expect(gameStart.players[0].name).toBe("Alice#1234")
      expect(gameStart.players[1].name).toBe("Bob#5678")
      expect(gameStart.gameType).toBe("GT_RANKED")
      expect(gameStart.formatType).toBe("FT_STANDARD")
    }
  })

  it("emits game_end event", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [...GAME_LINES, ...SETUP_LINES, ...GAME_END_LINES])

    const gameEnd = events.find((e) => e.type === "game_end")
    expect(gameEnd).toBeDefined()
    if (gameEnd?.type === "game_end") {
      expect(gameEnd.winner.name).toBe("Alice#1234")
      expect(gameEnd.loser.name).toBe("Bob#5678")
      expect(gameEnd.conceded).toBe(false)
    }
  })

  it("handles concede", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [
      ...GAME_LINES,
      ...SETUP_LINES,
      `D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=CONCEDED`,
      ...GAME_END_LINES,
    ])

    const gameEnd = events.find((e) => e.type === "game_end")
    if (gameEnd?.type === "game_end") {
      expect(gameEnd.conceded).toBe(true)
    }
  })

  it("handles card play in block", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [
      ...GAME_LINES,
      // Add a minion entity
      `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=10 CardID=CS2_029`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=HAND`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=COST value=3`,
      ...SETUP_LINES,
      // Play card
      `D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=PLAY Entity=[entityName=Minion id=10 zone=HAND zonePos=1 cardId=CS2_029 player=1] EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=0 SubOption=-1`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END`,
      ...GAME_END_LINES,
    ])

    const playEvents = events.filter((e) => e.type === "card_played")
    expect(playEvents).toHaveLength(1)
    if (playEvents[0].type === "card_played") {
      expect(playEvents[0].card.cardId).toBe("CS2_029")
    }
  })

  it("handles entity death in DEATHS block", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [
      ...GAME_LINES,
      `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=10 CardID=CS2_029`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1`,
      ...SETUP_LINES,
      `D 14:29:44.1279620 GameState.DebugPrintPower() - TAG_CHANGE Entity=10 tag=LAST_AFFECTED_BY value=70`,
      `D 14:29:44.1279620 GameState.DebugPrintPower() - BLOCK_START BlockType=DEATHS Entity=GameEntity EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=0 SubOption=-1`,
      `D 14:29:44.1279620 GameState.DebugPrintPower() -     TAG_CHANGE Entity=10 tag=ZONE value=GRAVEYARD`,
      `D 14:29:44.1279620 GameState.DebugPrintPower() - BLOCK_END`,
      ...GAME_END_LINES,
    ])

    const deathEvents = events.filter((e) => e.type === "entity_died")
    expect(deathEvents).toHaveLength(1)
    if (deathEvents[0].type === "entity_died") {
      expect(deathEvents[0].entity.cardId).toBe("CS2_029")
      expect(deathEvents[0].killedBy?.cardId).toBe("HERO_02a")
    }
  })

  it("handles card draw from TRIGGER block with SHOW_ENTITY", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [
      ...GAME_LINES,
      `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=30 CardID=`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=DECK`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2`,
      ...SETUP_LINES,
      `D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=TRIGGER Entity=GameEntity EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=-1 Target=0 SubOption=-1 TriggerKeyword=TAG_NOT_SET`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() -     SHOW_ENTITY - Updating Entity=30 CardID=CS2_222`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() -         tag=ZONE value=HAND`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() -         tag=CONTROLLER value=2`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() -         tag=CARDTYPE value=MINION`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END`,
      ...GAME_END_LINES,
    ])

    const drawEvents = events.filter((e) => e.type === "card_drawn")
    expect(drawEvents).toHaveLength(1)
    if (drawEvents[0].type === "card_drawn") {
      expect(drawEvents[0].card.cardId).toBe("CS2_222")
    }
  })

  it("returns correct game state", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    // Initially waiting
    expect(parser.getGameState().status).toBe("waiting")

    feedLines(parser, [...GAME_LINES, ...SETUP_LINES])

    const state = parser.getGameState()
    expect(state.status).toBe("in_game")
    expect(state.players).not.toBeNull()
    expect(state.players![0].name).toBe("Alice#1234")
    expect(state.players![1].name).toBe("Bob#5678")
    expect(state.players![0].heroHealth).toBe(30)
    expect(state.gameType).toBe("GT_RANKED")
    expect(state.currentTurn).toBe(1)
  })

  it("tracks game over status", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [...GAME_LINES, ...SETUP_LINES, ...GAME_END_LINES])

    expect(parser.getGameState().status).toBe("game_over")
  })

  it("resets on new CREATE_GAME", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [...GAME_LINES, ...SETUP_LINES, ...GAME_END_LINES])
    expect(parser.getGameState().status).toBe("game_over")

    // Start second game
    feedLines(parser, [...GAME_LINES, ...SETUP_LINES])

    // Should have two game_start events (one per game)
    const gameStarts = events.filter((e) => e.type === "game_start")
    expect(gameStarts).toHaveLength(2)
  })

  it("resolves UNKNOWN HUMAN PLAYER from PTL lines", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    const modifiedSetup = SETUP_LINES.map((line) =>
      line.includes("PlayerID=2, PlayerName=")
        ? `D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=UNKNOWN HUMAN PLAYER`
        : line,
    )

    feedLines(parser, [
      ...GAME_LINES,
      // PTL line with battletag
      `D 14:28:12.6252790 PowerTaskList.DebugPrintPower() -     TAG_CHANGE Entity=Bob#5678 tag=ZONE value=PLAY`,
      ...modifiedSetup,
    ])

    const gameStart = events.find((e) => e.type === "game_start")
    if (gameStart?.type === "game_start") {
      expect(gameStart.players[1].name).toBe("Bob#5678")
    }
  })

  it("processes metadata before block data", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    // Feed metadata AFTER game lines (as it happens in real logs)
    feedLines(parser, [...GAME_LINES, ...SETUP_LINES])

    const gameStart = events.find((e) => e.type === "game_start")
    if (gameStart?.type === "game_start") {
      expect(gameStart.gameType).toBe("GT_RANKED")
      expect(gameStart.formatType).toBe("FT_STANDARD")
    }
  })

  it("handles hero power usage", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [
      ...GAME_LINES,
      ...SETUP_LINES,
      `D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=PLAY Entity=[entityName=Lesser Heal id=69 zone=PLAY zonePos=0 cardId=CS1h_001 player=1] EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=[entityName=Morgl the Oracle id=70 zone=PLAY zonePos=0 cardId=HERO_02a player=2] SubOption=-1`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END`,
      ...GAME_END_LINES,
    ])

    const hpEvents = events.filter((e) => e.type === "hero_power_used")
    expect(hpEvents).toHaveLength(1)
    if (hpEvents[0].type === "hero_power_used") {
      expect(hpEvents[0].heroPower.cardId).toBe("CS1h_001")
      expect(hpEvents[0].target?.cardId).toBe("HERO_02a")
    }
  })

  it("handles root-level SHOW_ENTITY", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [
      ...GAME_LINES,
      `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=30 CardID=`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=DECK`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2`,
      ...SETUP_LINES,
      `D 14:28:12.6252790 GameState.DebugPrintPower() - SHOW_ENTITY - Updating Entity=30 CardID=CS2_222`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=HAND`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION`,
      ...GAME_END_LINES,
    ])

    // The SHOW_ENTITY at root should be processed without error
    expect(events.some((e) => e.type === "game_end")).toBe(true)
  })

  it("handles attack block with damage", () => {
    const events: GameEvent[] = []
    const parser = new StreamingParser((e) => events.push(e))

    feedLines(parser, [
      ...GAME_LINES,
      `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=10 CardID=CS2_029`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ATK value=3`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=3`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=20 CardID=CS2_119`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY`,
      `D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2`,
      ...SETUP_LINES,
      `D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=ATTACK Entity=[entityName=Minion id=10 zone=PLAY zonePos=1 cardId=CS2_029 player=1] EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=[entityName=Minion2 id=20 zone=PLAY zonePos=1 cardId=CS2_119 player=2] SubOption=-1`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() -     META_DATA - Meta=DAMAGE Data=3 InfoCount=1`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() -         Info[0] = 20`,
      `D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END`,
      ...GAME_END_LINES,
    ])

    const attackEvents = events.filter((e) => e.type === "attack")
    expect(attackEvents).toHaveLength(1)
    if (attackEvents[0].type === "attack") {
      expect(attackEvents[0].attacker.cardId).toBe("CS2_029")
      expect(attackEvents[0].defender.cardId).toBe("CS2_119")
      expect(attackEvents[0].defenderDamage).toBe(3)
    }
  })
})
