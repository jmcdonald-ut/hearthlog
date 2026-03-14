import { discoverSessions, parseSessionTimestamp } from "./discovery"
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
