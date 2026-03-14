import { parseGamesFromContent } from "./parser"
import { describe, expect, it } from "bun:test"

const SINGLE_GAME_WIN = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

const SINGLE_GAME_CONCEDE = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=CONCEDED
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

const MULTIPLE_GAMES = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON
D 15:00:00.0000000 GameState.DebugPrintPower() - CREATE_GAME
D 15:00:00.0000000 GameState.DebugPrintGame() - GameType=GT_CASUAL
D 15:00:00.0000000 GameState.DebugPrintGame() - FormatType=FT_WILD
D 15:00:00.0000000 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 15:00:00.0000000 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Charlie#9999
D 15:10:00.0000000 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=LOST
D 15:10:00.0000000 GameState.DebugPrintPower() - TAG_CHANGE Entity=Charlie#9999 tag=PLAYSTATE value=WON`

const UNKNOWN_PLAYER = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=UNKNOWN HUMAN PLAYER
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=freakbst#1129
D 14:28:12.6252790 PowerTaskList.DebugPrintPower() -     TAG_CHANGE Entity=Mayhamster#11312 tag=PLAYSTATE value=PLAYING
D 14:28:12.6252790 PowerTaskList.DebugPrintPower() -     TAG_CHANGE Entity=freakbst#1129 tag=PLAYSTATE value=PLAYING
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Mayhamster#11312 tag=PLAYSTATE value=CONCEDED
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Mayhamster#11312 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=freakbst#1129 tag=PLAYSTATE value=WON`

const INCOMPLETE_GAME = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678`

const PTL_CREATE_GAME = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678
D 14:28:12.6252790 PowerTaskList.DebugPrintPower() - CREATE_GAME
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

describe("parseGamesFromContent", () => {
  it("returns empty array for empty content", () => {
    expect(parseGamesFromContent("")).toEqual([])
  })

  it("returns empty array for content with no games", () => {
    expect(parseGamesFromContent("some random log output\n")).toEqual([])
  })

  it("parses single game with win/loss", () => {
    const games = parseGamesFromContent(SINGLE_GAME_WIN)
    expect(games).toHaveLength(1)

    const game = games[0]
    expect(game.gameNumber).toBe(1)
    expect(game.startTime).toBe("14:28:12")
    expect(game.endTime).toBe("14:36:10")
    expect(game.player1).toBe("Alice#1234")
    expect(game.player2).toBe("Bob#5678")
    expect(game.gameType).toBe("GT_RANKED")
    expect(game.formatType).toBe("FT_STANDARD")
    expect(game.result).toEqual({
      winner: "Alice#1234",
      loser: "Bob#5678",
      conceded: false,
    })
  })

  it("parses single game with concede", () => {
    const games = parseGamesFromContent(SINGLE_GAME_CONCEDE)
    expect(games).toHaveLength(1)

    const game = games[0]
    expect(game.result).toEqual({
      winner: "Alice#1234",
      loser: "Bob#5678",
      conceded: true,
    })
  })

  it("parses multiple games", () => {
    const games = parseGamesFromContent(MULTIPLE_GAMES)
    expect(games).toHaveLength(2)

    expect(games[0].gameNumber).toBe(1)
    expect(games[0].player2).toBe("Bob#5678")
    expect(games[0].gameType).toBe("GT_RANKED")
    expect(games[0].result?.winner).toBe("Alice#1234")

    expect(games[1].gameNumber).toBe(2)
    expect(games[1].player2).toBe("Charlie#9999")
    expect(games[1].gameType).toBe("GT_CASUAL")
    expect(games[1].formatType).toBe("FT_WILD")
    expect(games[1].result?.winner).toBe("Charlie#9999")
  })

  it("resolves UNKNOWN HUMAN PLAYER from PowerTaskList", () => {
    const games = parseGamesFromContent(UNKNOWN_PLAYER)
    expect(games).toHaveLength(1)

    const game = games[0]
    expect(game.player1).toBe("Mayhamster#11312")
    expect(game.player2).toBe("freakbst#1129")
    expect(game.result).toEqual({
      winner: "freakbst#1129",
      loser: "Mayhamster#11312",
      conceded: true,
    })
  })

  it("handles incomplete game (no result)", () => {
    const games = parseGamesFromContent(INCOMPLETE_GAME)
    expect(games).toHaveLength(1)

    const game = games[0]
    expect(game.player1).toBe("Alice#1234")
    expect(game.player2).toBe("Bob#5678")
    expect(game.endTime).toBeNull()
    expect(game.result).toBeNull()
  })

  it("ignores PowerTaskList CREATE_GAME", () => {
    const games = parseGamesFromContent(PTL_CREATE_GAME)
    expect(games).toHaveLength(1)
    expect(games[0].result?.winner).toBe("Alice#1234")
  })
})
