import fs from "node:fs"

import type { GameInfo, GameResult } from "@/types"

const CREATE_GAME_RE =
  /^D (\d{2}:\d{2}:\d{2})\.\d+ GameState\.DebugPrintPower\(\) -\s+CREATE_GAME\s*$/

const PLAYER_NAME_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintGame\(\) - PlayerID=(\d+), PlayerName=(.+?)\s*$/

const GAME_TYPE_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintGame\(\) - GameType=(\S+)\s*$/

const FORMAT_TYPE_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintGame\(\) - FormatType=(\S+)\s*$/

const PLAYSTATE_RE =
  /^D (\d{2}:\d{2}:\d{2})\.\d+ GameState\.DebugPrintPower\(\) -\s+TAG_CHANGE Entity=(.+) tag=PLAYSTATE value=(WON|LOST|CONCEDED)\s*$/

const PTL_TAG_CHANGE_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ PowerTaskList\.DebugPrintPower\(\) -\s+TAG_CHANGE Entity=(.+?) tag=\w+ value=\w+\s*$/

export function parseGamesFromPowerLog(powerLogPath: string): GameInfo[] {
  const content = fs.readFileSync(powerLogPath, "utf-8")
  return parseGamesFromContent(content)
}

export function parseGamesFromContent(content: string): GameInfo[] {
  const lines = content.split("\n")

  const gameStarts: { time: string; line: number }[] = []
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(CREATE_GAME_RE)
    if (m) gameStarts.push({ time: m[1], line: i })
  }

  return gameStarts.map((start, idx) => {
    const endLine =
      idx + 1 < gameStarts.length ? gameStarts[idx + 1].line : lines.length
    return parseSection(lines.slice(start.line, endLine), start.time, idx + 1)
  })
}

function parseSection(
  lines: string[],
  startTime: string,
  gameNumber: number,
): GameInfo {
  const players: Record<string, string> = {}
  let gameType = ""
  let formatType = ""
  let winner: string | null = null
  let loser: string | null = null
  let endTime: string | null = null
  const conceded = new Set<string>()
  const ptlEntities = new Set<string>()

  for (const line of lines) {
    let m: RegExpMatchArray | null

    m = line.match(PLAYER_NAME_RE)
    if (m) {
      players[m[1]] = m[2]
      continue
    }

    m = line.match(GAME_TYPE_RE)
    if (m) {
      gameType = m[1]
      continue
    }

    m = line.match(FORMAT_TYPE_RE)
    if (m) {
      formatType = m[1]
      continue
    }

    m = line.match(PLAYSTATE_RE)
    if (m) {
      const [, time, entity, state] = m
      if (state === "CONCEDED") conceded.add(entity)
      else if (state === "WON") {
        winner = entity
        endTime = time
      } else if (state === "LOST") {
        loser = entity
      }
      continue
    }

    m = line.match(PTL_TAG_CHANGE_RE)
    if (m) ptlEntities.add(m[1])
  }

  let player1 = players["1"] ?? ""
  let player2 = players["2"] ?? ""

  // Build set of all known real battletags for UNKNOWN HUMAN PLAYER resolution
  const knownNames = new Set<string>()
  for (const entity of ptlEntities) {
    if (entity !== "UNKNOWN HUMAN PLAYER" && entity.includes("#")) {
      knownNames.add(entity)
    }
  }
  if (winner?.includes("#")) knownNames.add(winner)
  if (loser?.includes("#")) knownNames.add(loser)
  for (const entity of conceded) {
    if (entity.includes("#")) knownNames.add(entity)
  }

  if (player1 === "UNKNOWN HUMAN PLAYER") {
    player1 = resolveUnknownPlayer(player2, knownNames)
  } else if (player2 === "UNKNOWN HUMAN PLAYER") {
    player2 = resolveUnknownPlayer(player1, knownNames)
  }

  let result: GameResult | null = null
  if (winner && loser) {
    result = {
      winner,
      loser,
      conceded: conceded.has(loser),
    }
  }

  return {
    gameNumber,
    startTime,
    endTime,
    player1,
    player2,
    gameType,
    formatType,
    result,
  }
}

function resolveUnknownPlayer(
  knownPlayer: string,
  knownNames: Set<string>,
): string {
  for (const name of knownNames) {
    if (name !== knownPlayer) {
      return name
    }
  }
  return "UNKNOWN HUMAN PLAYER"
}
