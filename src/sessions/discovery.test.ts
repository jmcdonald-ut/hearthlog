import {
  discoverSessions,
  loadSessionGames,
  parseSessionTimestamp,
} from "./discovery"
import { afterEach, describe, expect, it } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

let tmpDirs: string[] = []

afterEach(() => {
  for (const dir of tmpDirs) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
  tmpDirs = []
})

function createTmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hearthlog-discovery-"))
  tmpDirs.push(dir)
  return dir
}

const DEEP_PARSER_POWER_LOG = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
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
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

const MINIMAL_POWER_LOG = `D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED
D 14:28:12.6252790 GameState.DebugPrintGame() - FormatType=FT_STANDARD
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=1, PlayerName=Alice#1234
D 14:28:12.6252790 GameState.DebugPrintGame() - PlayerID=2, PlayerName=Bob#5678
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Bob#5678 tag=PLAYSTATE value=LOST
D 14:36:10.8320980 GameState.DebugPrintPower() - TAG_CHANGE Entity=Alice#1234 tag=PLAYSTATE value=WON`

describe("parseSessionTimestamp", () => {
  it("parses valid session directory name", () => {
    const date = parseSessionTimestamp("Hearthstone_2026_03_14_14_27_12")
    expect(date).not.toBeNull()
    expect(date!.getFullYear()).toBe(2026)
    expect(date!.getMonth()).toBe(2)
    expect(date!.getDate()).toBe(14)
    expect(date!.getHours()).toBe(14)
    expect(date!.getMinutes()).toBe(27)
    expect(date!.getSeconds()).toBe(12)
  })

  it("returns null for invalid names", () => {
    expect(parseSessionTimestamp("not-a-session")).toBeNull()
    expect(parseSessionTimestamp("Hearthstone_2026_03_14")).toBeNull()
    expect(parseSessionTimestamp("")).toBeNull()
  })
})

describe("discoverSessions", () => {
  it("discovers sessions with Power.log", () => {
    const tmpDir = createTmpDir()
    const sessionDir = path.join(tmpDir, "Hearthstone_2026_03_14_14_27_12")
    fs.mkdirSync(sessionDir)
    fs.writeFileSync(path.join(sessionDir, "Power.log"), MINIMAL_POWER_LOG)

    const sessions = discoverSessions(tmpDir)
    expect(sessions).toHaveLength(1)
    expect(sessions[0].hasPowerLog).toBe(true)
    expect(sessions[0].gameCount).toBe(1)
    expect(sessions[0].games[0].player1).toBe("Alice#1234")
  })

  it("discovers sessions without Power.log", () => {
    const tmpDir = createTmpDir()
    fs.mkdirSync(path.join(tmpDir, "Hearthstone_2026_03_14_10_00_00"))

    const sessions = discoverSessions(tmpDir)
    expect(sessions).toHaveLength(1)
    expect(sessions[0].hasPowerLog).toBe(false)
    expect(sessions[0].gameCount).toBe(0)
    expect(sessions[0].games).toHaveLength(0)
  })

  it("ignores non-matching directories", () => {
    const tmpDir = createTmpDir()
    fs.mkdirSync(path.join(tmpDir, "some-other-dir"))
    fs.mkdirSync(path.join(tmpDir, "Hearthstone_2026_03_14_10_00_00"))

    const sessions = discoverSessions(tmpDir)
    expect(sessions).toHaveLength(1)
  })

  it("ignores files (non-directories)", () => {
    const tmpDir = createTmpDir()
    fs.writeFileSync(
      path.join(tmpDir, "Hearthstone_2026_03_14_10_00_00"),
      "not a dir",
    )

    const sessions = discoverSessions(tmpDir)
    expect(sessions).toHaveLength(0)
  })

  it("sorts sessions by timestamp descending", () => {
    const tmpDir = createTmpDir()
    fs.mkdirSync(path.join(tmpDir, "Hearthstone_2026_03_10_10_00_00"))
    fs.mkdirSync(path.join(tmpDir, "Hearthstone_2026_03_14_14_00_00"))
    fs.mkdirSync(path.join(tmpDir, "Hearthstone_2026_03_12_12_00_00"))

    const sessions = discoverSessions(tmpDir)
    expect(sessions).toHaveLength(3)
    expect(sessions[0].dirName).toBe("Hearthstone_2026_03_14_14_00_00")
    expect(sessions[1].dirName).toBe("Hearthstone_2026_03_12_12_00_00")
    expect(sessions[2].dirName).toBe("Hearthstone_2026_03_10_10_00_00")
  })

  it("returns empty array for empty directory", () => {
    const tmpDir = createTmpDir()
    const sessions = discoverSessions(tmpDir)
    expect(sessions).toHaveLength(0)
  })
})

describe("loadSessionGames", () => {
  it("loads games from a session with Power.log", () => {
    const tmpDir = createTmpDir()
    const sessionDir = path.join(tmpDir, "Hearthstone_2026_03_14_14_27_12")
    fs.mkdirSync(sessionDir)
    fs.writeFileSync(path.join(sessionDir, "Power.log"), DEEP_PARSER_POWER_LOG)

    const sessions = discoverSessions(tmpDir)
    const games = loadSessionGames(sessions[0])
    expect(games).toHaveLength(1)
    expect(games[0].gameType).toBe("GT_RANKED")
    expect(games[0].formatType).toBe("FT_STANDARD")
  })

  it("returns empty array for session without Power.log", () => {
    const tmpDir = createTmpDir()
    const sessionDir = path.join(tmpDir, "Hearthstone_2026_03_14_10_00_00")
    fs.mkdirSync(sessionDir)

    const sessions = discoverSessions(tmpDir)
    const games = loadSessionGames(sessions[0])
    expect(games).toHaveLength(0)
  })
})
