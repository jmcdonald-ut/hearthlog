import { SessionWatcher } from "./session-watcher"
import { afterEach, describe, expect, it } from "bun:test"

import type { SessionInfo } from "@/types"

const FAST_POLL = 100

function makeSession(name: string, hasPowerLog = true): SessionInfo {
  return {
    dirName: name,
    path: `/fake/logs/${name}`,
    timestamp: new Date(),
    hasPowerLog,
    gameCount: 0,
    games: [],
  }
}

describe("SessionWatcher", () => {
  let watcher: SessionWatcher | null = null

  afterEach(() => {
    watcher?.stop()
    watcher = null
  })

  it("detects initial session", async () => {
    const sessions = [makeSession("Hearthstone_2026_03_14_10_00_00")]
    let detectedPath = ""
    let detectedName = ""

    watcher = new SessionWatcher(
      "/fake/logs",
      (p, n) => {
        detectedPath = p
        detectedName = n
      },
      () => sessions,
      FAST_POLL,
    )

    watcher.start()
    await new Promise((r) => setTimeout(r, 50))

    expect(detectedPath).toBe(
      "/fake/logs/Hearthstone_2026_03_14_10_00_00/Power.log",
    )
    expect(detectedName).toBe("Hearthstone_2026_03_14_10_00_00")
  })

  it("detects session change on poll", async () => {
    const sessions = [makeSession("Hearthstone_2026_03_14_10_00_00")]
    const changes: string[] = []

    watcher = new SessionWatcher(
      "/fake/logs",
      (_p, n) => {
        changes.push(n)
      },
      () => sessions,
      FAST_POLL,
    )

    watcher.start()
    await new Promise((r) => setTimeout(r, 50))

    // Simulate new session appearing
    sessions.unshift(makeSession("Hearthstone_2026_03_14_11_00_00"))

    // Wait for next poll
    await new Promise((r) => setTimeout(r, 200))

    expect(changes).toContain("Hearthstone_2026_03_14_10_00_00")
    expect(changes).toContain("Hearthstone_2026_03_14_11_00_00")
  })

  it("does not re-emit same session", async () => {
    const sessions = [makeSession("Hearthstone_2026_03_14_10_00_00")]
    let changeCount = 0

    watcher = new SessionWatcher(
      "/fake/logs",
      () => {
        changeCount++
      },
      () => sessions,
      FAST_POLL,
    )

    watcher.start()
    await new Promise((r) => setTimeout(r, 350))

    // Should only emit once despite multiple polls
    expect(changeCount).toBe(1)
  })

  it("ignores sessions without Power.log", async () => {
    const sessions = [makeSession("Hearthstone_2026_03_14_10_00_00", false)]
    let changeCount = 0

    watcher = new SessionWatcher(
      "/fake/logs",
      () => {
        changeCount++
      },
      () => sessions,
      FAST_POLL,
    )

    watcher.start()
    await new Promise((r) => setTimeout(r, 50))

    expect(changeCount).toBe(0)
  })

  it("handles empty sessions", async () => {
    let changeCount = 0

    watcher = new SessionWatcher(
      "/fake/logs",
      () => {
        changeCount++
      },
      () => [],
      FAST_POLL,
    )

    watcher.start()
    await new Promise((r) => setTimeout(r, 50))

    expect(changeCount).toBe(0)
  })
})
