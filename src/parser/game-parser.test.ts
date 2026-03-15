import { parseGames } from "./game-parser"
import { describe, expect, it } from "bun:test"

const MINIMAL_GAME = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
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
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ENTITY_ID value=68
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=30
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=69 CardID=CS1h_001
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO_POWER
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ENTITY_ID value=69
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=70 CardID=HERO_02a
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ENTITY_ID value=70
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=30
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=71 CardID=CS1h_002
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO_POWER
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ENTITY_ID value=71
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=PLAYSTATE value=PLAYING
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=3 tag=PLAYSTATE value=PLAYING
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=FIRST_PLAYER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=CURRENT_PLAYER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=1 tag=TURN value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=GameEntity tag=STEP value=MAIN_READY
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=CONCEDED
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

const GAME_WITH_PLAY = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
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
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=70 CardID=HERO_02a
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=30
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=10 CardID=CS2_029
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=SPELL
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=HAND
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=COST value=4
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=FIRST_PLAYER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=CURRENT_PLAYER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=1 tag=TURN value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=GameEntity tag=STEP value=MAIN_READY
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=PLAY Entity=[entityName=Fireball id=10 zone=HAND zonePos=1 cardId=CS2_029 player=1] EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=[entityName=Morgl the Oracle id=70 zone=PLAY zonePos=0 cardId=HERO_02a player=2] SubOption=-1
D 14:29:07.6301070 GameState.DebugPrintPower() -     TAG_CHANGE Entity=Alice#1234 tag=NUM_CARDS_PLAYED_THIS_TURN value=1
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

const GAME_WITH_ATTACK = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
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
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=70 CardID=HERO_02a
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=HERO
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=30
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=20 CardID=MIS_307
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ATK value=3
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=HEALTH value=2
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=FIRST_PLAYER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=2 tag=CURRENT_PLAYER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=1 tag=TURN value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=GameEntity tag=STEP value=MAIN_READY
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678
D 14:29:44.1279620 GameState.DebugPrintPower() - BLOCK_START BlockType=ATTACK Entity=[entityName=Murloc Growfin id=20 zone=PLAY zonePos=1 cardId=MIS_307 player=1] EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=[entityName=Morgl the Oracle id=70 zone=PLAY zonePos=0 cardId=HERO_02a player=2] SubOption=-1
D 14:29:44.1279620 GameState.DebugPrintPower() -     META_DATA - Meta=DAMAGE Data=3 InfoCount=1
D 14:29:44.1279620 GameState.DebugPrintPower() -     TAG_CHANGE Entity=70 tag=DAMAGE value=3
D 14:29:44.1279620 GameState.DebugPrintPower() -     META_DATA - Meta=DAMAGE Data=0 InfoCount=1
D 14:29:44.1279620 GameState.DebugPrintPower() - BLOCK_END
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

describe("parseGames", () => {
  it("returns empty array for empty content", () => {
    expect(parseGames("")).toEqual([])
  })

  it("parses a minimal game with correct players and result", () => {
    const games = parseGames(MINIMAL_GAME)
    expect(games).toHaveLength(1)

    const game = games[0]
    expect(game.gameType).toBe("GT_RANKED")
    expect(game.formatType).toBe("FT_STANDARD")
    expect(game.players[0].name).toBe("Alice#1234")
    expect(game.players[0].playerId).toBe(1)
    expect(game.players[1].name).toBe("Bob#5678")
    expect(game.players[1].playerId).toBe(2)
    expect(game.result).toEqual({
      winner: "Alice#1234",
      loser: "Bob#5678",
      conceded: true,
    })
  })

  it("produces game_start and game_end events", () => {
    const games = parseGames(MINIMAL_GAME)
    const game = games[0]

    const startEvents = game.events.filter((e) => e.type === "game_start")
    expect(startEvents).toHaveLength(1)

    const endEvents = game.events.filter((e) => e.type === "game_end")
    expect(endEvents).toHaveLength(1)
    if (endEvents[0].type === "game_end") {
      expect(endEvents[0].winner.name).toBe("Alice#1234")
      expect(endEvents[0].loser.name).toBe("Bob#5678")
      expect(endEvents[0].conceded).toBe(true)
    }
  })

  it("produces turn_start events", () => {
    const games = parseGames(MINIMAL_GAME)
    const game = games[0]

    const turnEvents = game.events.filter((e) => e.type === "turn_start")
    expect(turnEvents.length).toBeGreaterThanOrEqual(1)
    if (turnEvents[0].type === "turn_start") {
      expect(turnEvents[0].turnNumber).toBe(1)
    }
  })

  it("builds turns from events", () => {
    const games = parseGames(MINIMAL_GAME)
    const game = games[0]
    expect(game.turns.length).toBeGreaterThanOrEqual(1)
    expect(game.turns[0].turnNumber).toBe(1)
  })

  it("detects card played events", () => {
    const games = parseGames(GAME_WITH_PLAY)
    const game = games[0]

    const playEvents = game.events.filter((e) => e.type === "card_played")
    expect(playEvents).toHaveLength(1)
    if (playEvents[0].type === "card_played") {
      expect(playEvents[0].card.cardId).toBe("CS2_029")
      expect(playEvents[0].target).not.toBeNull()
      expect(playEvents[0].target?.cardId).toBe("HERO_02a")
    }
  })

  it("detects attack events", () => {
    const games = parseGames(GAME_WITH_ATTACK)
    const game = games[0]

    const attackEvents = game.events.filter((e) => e.type === "attack")
    expect(attackEvents).toHaveLength(1)
    if (attackEvents[0].type === "attack") {
      expect(attackEvents[0].attacker.cardId).toBe("MIS_307")
      expect(attackEvents[0].defender.cardId).toBe("HERO_02a")
      expect(attackEvents[0].defenderDamage).toBe(3)
    }
  })

  it("tracks entity state", () => {
    const games = parseGames(MINIMAL_GAME)
    const game = games[0]

    // Hero entities should exist
    expect(game.entities[68]).toBeDefined()
    expect(game.entities[68].cardType).toBe("HERO")
    expect(game.entities[68].health).toBe(30)
  })

  it("detects player who goes first", () => {
    const games = parseGames(MINIMAL_GAME)
    const game = games[0]

    expect(game.players[0].goesFirst).toBe(true)
    expect(game.players[1].goesFirst).toBe(false)
  })

  it("parses multiple games", () => {
    const content = MINIMAL_GAME + "\n" + GAME_WITH_PLAY
    const games = parseGames(content)
    expect(games).toHaveLength(2)
    expect(games[0].result?.winner).toBe("Alice#1234")
    expect(games[1].result?.winner).toBe("Alice#1234")
  })

  it("resolves UNKNOWN HUMAN PLAYER for player 1", () => {
    const content =
      MINIMAL_GAME.replace(
        "PlayerID=1, PlayerName=Alice#1234",
        "PlayerID=1, PlayerName=UNKNOWN HUMAN PLAYER",
      ) +
      "\nD 14:28:12.6252790 PowerTaskList.DebugPrintPower() -     TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=PLAYING"
    const games = parseGames(content)
    expect(games[0].players[0].name).toBe("Alice#1234")
  })

  it("resolves UNKNOWN HUMAN PLAYER for player 2", () => {
    const content =
      MINIMAL_GAME.replace(
        "PlayerID=2, PlayerName=Bob#5678",
        "PlayerID=2, PlayerName=UNKNOWN HUMAN PLAYER",
      ) +
      "\nD 14:28:12.6252790 PowerTaskList.DebugPrintPower() -     TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=PLAYING"
    const games = parseGames(content)
    expect(games[0].players[1].name).toBe("Bob#5678")
  })

  it("keeps UNKNOWN HUMAN PLAYER when no resolution available", () => {
    // Incomplete game with no PLAYSTATE or PTL lines to resolve from
    const content = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintPower() -     GameEntity EntityID=1
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=GAME
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=UNKNOWN HUMAN PLAYER`
    const games = parseGames(content)
    expect(games[0].players[1].name).toBe("UNKNOWN HUMAN PLAYER")
  })

  it("handles game with no CREATE_GAME data gracefully", () => {
    // A game that only has DebugPrintGame metadata and PLAYSTATE changes
    const content = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678`
    const games = parseGames(content)
    expect(games).toHaveLength(1)
    expect(games[0].players[0].name).toBe("Alice#1234")
    expect(games[0].players[1].name).toBe("Bob#5678")
  })
})
