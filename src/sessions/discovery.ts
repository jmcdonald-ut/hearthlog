import { parseGamesFromPowerLog } from "./parser"
import fs from "node:fs"
import path from "node:path"

import { parseGames } from "@/parser/game-parser"
import type { Game, GameInfo, SessionInfo } from "@/types"

const SESSION_DIR_PATTERN =
  /^Hearthstone_(\d{4})_(\d{2})_(\d{2})_(\d{2})_(\d{2})_(\d{2})$/

export function parseSessionTimestamp(dirName: string): Date | null {
  const match = dirName.match(SESSION_DIR_PATTERN)
  if (!match) return null
  const [, year, month, day, hour, minute, second] = match
  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  )
}

export function discoverSessions(logsDir: string): SessionInfo[] {
  const entries = fs.readdirSync(logsDir, { withFileTypes: true })
  const sessions: SessionInfo[] = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const timestamp = parseSessionTimestamp(entry.name)
    if (!timestamp) continue

    const sessionPath = path.join(logsDir, entry.name)
    const powerLogPath = path.join(sessionPath, "Power.log")
    const hasPowerLog = fs.existsSync(powerLogPath)

    let games: GameInfo[] = []
    if (hasPowerLog) {
      games = parseGamesFromPowerLog(powerLogPath)
    }

    sessions.push({
      dirName: entry.name,
      path: sessionPath,
      timestamp,
      hasPowerLog,
      gameCount: games.length,
      games,
    })
  }

  sessions.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
  return sessions
}

export function loadSessionGames(session: SessionInfo): Game[] {
  const powerLogPath = path.join(session.path, "Power.log")
  if (!fs.existsSync(powerLogPath)) return []
  const content = fs.readFileSync(powerLogPath, "utf-8")
  return parseGames(content)
}
