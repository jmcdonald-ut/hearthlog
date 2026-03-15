import { parseGames } from "./game-parser"
import { describe, expect, it } from "bun:test"

// Shared game header for test fixtures
const GAME_HEADER = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintPower() -     GameEntity EntityID=1
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=GAME
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ENTITY_ID value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -     Player EntityID=2 PlayerID=1 GameAccountId=[hi=123 lo=456]
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CONTROLLER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=PLAYER
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=PLAYER_ID value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=HERO_ENTITY value=68
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ENTITY_ID value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     Player EntityID=3 PlayerID=2 GameAccountId=[hi=123 lo=789]
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=PLAYER
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=PLAYER_ID value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=HERO_ENTITY value=70
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ENTITY_ID value=3
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=68 CardID=HERO_09ai
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=30
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=69 CardID=CS1h_001
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO_POWER
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=70 CardID=HERO_02a
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=30
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=71 CardID=CS1h_002
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO_POWER
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2`

// Common setup: initial entities + first player + turn 1
const GAME_SETUP = `${GAME_HEADER}
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=10 CardID=CS2_029
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ATK value=3
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=3
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=20 CardID=CS2_119
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ATK value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=2
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=30 CardID=
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=DECK
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=FIRST_PLAYER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=CURRENT_PLAYER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=1 tag=TURN value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=GameEntity tag=STEP value=MAIN_READY
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678`

const GAME_END = `D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

describe("event extraction", () => {
  it("extracts entity_died from DEATHS block", () => {
    const content = `${GAME_SETUP}
D 14:29:44.1279620 GameState.DebugPrintPower() - TAG_CHANGE Entity=10 tag=LAST_AFFECTED_BY value=70
D 14:29:44.1279620 GameState.DebugPrintPower() - BLOCK_START BlockType=DEATHS Entity=GameEntity EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=0 SubOption=-1
D 14:29:44.1279620 GameState.DebugPrintPower() -     TAG_CHANGE Entity=10 tag=ZONE value=GRAVEYARD
D 14:29:44.1279620 GameState.DebugPrintPower() - BLOCK_END
${GAME_END}`

    const games = parseGames(content)
    const deathEvents = games[0].events.filter((e) => e.type === "entity_died")
    expect(deathEvents).toHaveLength(1)
    if (deathEvents[0].type === "entity_died") {
      expect(deathEvents[0].entity.cardId).toBe("CS2_029")
      expect(deathEvents[0].killedBy).not.toBeNull()
      expect(deathEvents[0].killedBy?.cardId).toBe("HERO_02a")
    }
  })

  it("extracts hero_power_used from PLAY block with HERO_POWER card type", () => {
    const content = `${GAME_SETUP}
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=PLAY Entity=[entityName=Lesser Heal id=69 zone=PLAY zonePos=0 cardId=CS1h_001 player=1] EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=[entityName=Morgl the Oracle id=70 zone=PLAY zonePos=0 cardId=HERO_02a player=2] SubOption=-1
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END
${GAME_END}`

    const games = parseGames(content)
    const hpEvents = games[0].events.filter((e) => e.type === "hero_power_used")
    expect(hpEvents).toHaveLength(1)
    if (hpEvents[0].type === "hero_power_used") {
      expect(hpEvents[0].heroPower.cardId).toBe("CS1h_001")
      expect(hpEvents[0].target).not.toBeNull()
      expect(hpEvents[0].target?.cardId).toBe("HERO_02a")
    }
  })

  it("extracts card_drawn from TRIGGER block with SHOW_ENTITY", () => {
    const content = `${GAME_SETUP}
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=TRIGGER Entity=GameEntity EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=-1 Target=0 SubOption=-1 TriggerKeyword=TAG_NOT_SET
D 14:29:07.6301070 GameState.DebugPrintPower() -     SHOW_ENTITY - Updating Entity=30 CardID=CS2_222
D 14:29:07.6301070 GameState.DebugPrintPower() -         tag=ZONE value=HAND
D 14:29:07.6301070 GameState.DebugPrintPower() -         tag=CONTROLLER value=2
D 14:29:07.6301070 GameState.DebugPrintPower() -         tag=CARDTYPE value=MINION
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END
${GAME_END}`

    const games = parseGames(content)
    const drawEvents = games[0].events.filter((e) => e.type === "card_drawn")
    expect(drawEvents).toHaveLength(1)
    if (drawEvents[0].type === "card_drawn") {
      expect(drawEvents[0].card.cardId).toBe("CS2_222")
    }
  })

  it("extracts card_drawn from TRIGGER block with DECK→HAND zone transition", () => {
    const content = `${GAME_SETUP}
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=TRIGGER Entity=GameEntity EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=-1 Target=0 SubOption=-1 TriggerKeyword=TAG_NOT_SET
D 14:29:07.6301070 GameState.DebugPrintPower() -     TAG_CHANGE Entity=30 tag=ZONE value=HAND
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END
${GAME_END}`

    const games = parseGames(content)
    const drawEvents = games[0].events.filter((e) => e.type === "card_drawn")
    expect(drawEvents).toHaveLength(1)
    if (drawEvents[0].type === "card_drawn") {
      expect(drawEvents[0].card.id).toBe(30)
    }
  })

  it("does not emit card_drawn for non-DECK→HAND transitions", () => {
    const content = `${GAME_SETUP}
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=TRIGGER Entity=GameEntity EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=-1 Target=0 SubOption=-1 TriggerKeyword=TAG_NOT_SET
D 14:29:07.6301070 GameState.DebugPrintPower() -     TAG_CHANGE Entity=10 tag=ZONE value=HAND
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END
${GAME_END}`

    const games = parseGames(content)
    // Entity 10 is in PLAY, not DECK, so no draw event
    const drawEvents = games[0].events.filter((e) => e.type === "card_drawn")
    expect(drawEvents).toHaveLength(0)
  })

  it("handles game end without concede", () => {
    const content = `${GAME_SETUP}
${GAME_END}`

    const games = parseGames(content)
    const endEvents = games[0].events.filter((e) => e.type === "game_end")
    expect(endEvents).toHaveLength(1)
    if (endEvents[0].type === "game_end") {
      expect(endEvents[0].conceded).toBe(false)
    }
  })

  it("handles game end with concede", () => {
    const content = `${GAME_SETUP}
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=CONCEDED
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

    const games = parseGames(content)
    const endEvents = games[0].events.filter((e) => e.type === "game_end")
    expect(endEvents).toHaveLength(1)
    if (endEvents[0].type === "game_end") {
      expect(endEvents[0].conceded).toBe(true)
      expect(endEvents[0].loser.name).toBe("Bob#5678")
    }
  })

  it("emits only one game_end event", () => {
    const content = `${GAME_SETUP}
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

    const games = parseGames(content)
    const endEvents = games[0].events.filter((e) => e.type === "game_end")
    expect(endEvents).toHaveLength(1)
  })

  it("handles card play with no target", () => {
    const content = `${GAME_SETUP}
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=PLAY Entity=[entityName=Minion id=10 zone=PLAY zonePos=1 cardId=CS2_029 player=1] EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=0 SubOption=-1
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END
${GAME_END}`

    const games = parseGames(content)
    const playEvents = games[0].events.filter((e) => e.type === "card_played")
    expect(playEvents).toHaveLength(1)
    if (playEvents[0].type === "card_played") {
      expect(playEvents[0].target).toBeNull()
    }
  })

  it("processes SHOW_ENTITY at root level for local player detection", () => {
    const content = `${GAME_SETUP}
D 14:28:12.6252790 GameState.DebugPrintPower() - SHOW_ENTITY - Updating Entity=30 CardID=CS2_222
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=HAND
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION
${GAME_END}`

    const games = parseGames(content)
    // Entity 30 revealed with CONTROLLER=2, so local player should be player 2
    expect(games[0].entities[30].cardId).toBe("CS2_222")
  })

  it("creates FULL_ENTITY at root level", () => {
    const content = `${GAME_SETUP}
D 14:29:07.6301070 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=99 CardID=CS2_234
D 14:29:07.6301070 GameState.DebugPrintPower() -     tag=ZONE value=HAND
D 14:29:07.6301070 GameState.DebugPrintPower() -     tag=CONTROLLER value=1
D 14:29:07.6301070 GameState.DebugPrintPower() -     tag=CARDTYPE value=SPELL
${GAME_END}`

    const games = parseGames(content)
    expect(games[0].entities[99]).toBeDefined()
    expect(games[0].entities[99].cardId).toBe("CS2_234")
    expect(games[0].entities[99].zone).toBe("HAND")
  })

  it("handles entity_died without killedBy", () => {
    const content = `${GAME_SETUP}
D 14:29:44.1279620 GameState.DebugPrintPower() - BLOCK_START BlockType=DEATHS Entity=GameEntity EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=0 SubOption=-1
D 14:29:44.1279620 GameState.DebugPrintPower() -     TAG_CHANGE Entity=10 tag=ZONE value=GRAVEYARD
D 14:29:44.1279620 GameState.DebugPrintPower() - BLOCK_END
${GAME_END}`

    const games = parseGames(content)
    const deathEvents = games[0].events.filter((e) => e.type === "entity_died")
    expect(deathEvents).toHaveLength(1)
    if (deathEvents[0].type === "entity_died") {
      expect(deathEvents[0].killedBy).toBeNull()
    }
  })
})
