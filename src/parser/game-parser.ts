import { parseBlocks } from "./block-parser"
import { EntityTracker } from "./entity-tracker"
import type { GameMetadata } from "./event-extractor"
import { extractEvents } from "./event-processor"
import { parseGameOptions } from "./options-parser"
import { tokenizeLines } from "./tokenizer"

import type {
  BoardSnapshot,
  Game,
  GameEvent,
  GameResult,
  Turn,
  TurnOptions,
} from "@/types"

const CREATE_GAME_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintPower\(\) -\s+CREATE_GAME\s*$/

const PLAYER_NAME_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintGame\(\) - PlayerID=(\d+), PlayerName=(.+?)\s*$/

const GAME_TYPE_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintGame\(\) - GameType=(\S+)\s*$/

const FORMAT_TYPE_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintGame\(\) - FormatType=(\S+)\s*$/

const PLAYSTATE_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintPower\(\) -\s+TAG_CHANGE Entity=(.+) tag=PLAYSTATE value=(WON|LOST|CONCEDED)\s*$/

const PTL_TAG_CHANGE_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ PowerTaskList\.DebugPrintPower\(\) -\s+TAG_CHANGE Entity=(.+?) tag=\w+ value=\w+\s*$/

export function parseGames(content: string): Game[] {
  const allLines = content.split("\n")

  // Find game boundaries (CREATE_GAME lines from GameState only)
  const gameStarts: number[] = []
  for (let i = 0; i < allLines.length; i++) {
    if (CREATE_GAME_RE.test(allLines[i])) {
      gameStarts.push(i)
    }
  }

  return gameStarts.map((startLine, idx) => {
    const endLine =
      idx + 1 < gameStarts.length ? gameStarts[idx + 1] : allLines.length
    const gameLines = allLines.slice(startLine, endLine)
    return parseGame(gameLines)
  })
}

function parseGame(lines: string[]): Game {
  // Extract metadata from DebugPrintGame lines
  const metadata = extractMetadata(lines)

  // Filter to GameState.DebugPrintPower lines only
  const gameStateLines = lines.filter((line) =>
    line.includes("GameState.DebugPrintPower()"),
  )

  // Tokenize
  const tokens = tokenizeLines(gameStateLines)

  // Parse blocks
  const parseResult = parseBlocks(tokens)

  // Build entity tracker from CREATE_GAME region
  const tracker = new EntityTracker()

  if (parseResult.createGameLines) {
    const cg = parseResult.createGameLines

    // Game entity
    tracker.createEntity(cg.gameEntityId, "", "GameEntity", {
      CARDTYPE: "GAME",
      ...cg.gameEntityTags,
    })
    tracker.setEntityName(cg.gameEntityId, "GameEntity")

    // Players
    for (const p of cg.players) {
      const name =
        p.playerId === 1 ? metadata.player1Name : metadata.player2Name
      tracker.createEntity(p.entityId, "", name, {
        CARDTYPE: "PLAYER",
        PLAYER_ID: String(p.playerId),
        ...p.tags,
      })
      if (name) {
        tracker.setEntityName(p.entityId, name)
      }
    }

    // Initial entities (cards in decks, heroes, hero powers)
    for (const fe of cg.fullEntities) {
      tracker.createEntity(fe.id, fe.cardId, "", fe.tags)
    }
  }

  // Extract events
  const { events, processor } = extractEvents(parseResult, tracker, metadata)

  // Parse options from raw lines (DebugPrintOptions is not in tokenized output)
  const optionsBlocks = parseGameOptions(lines)

  // Build turns from events with snapshots
  const turns = buildTurns(events, processor.turnSnapshots)

  // Correlate options blocks with turns by sequential position
  let turnOptionsMap: Record<number, TurnOptions> | undefined
  if (optionsBlocks.length > 0) {
    turnOptionsMap = {}
    // Options blocks appear in turn order — match them to turns
    const playerTurnNumbers = turns.map((t) => t.turnNumber)
    for (
      let i = 0;
      i < optionsBlocks.length && i < playerTurnNumbers.length;
      i++
    ) {
      turnOptionsMap[playerTurnNumbers[i]] = optionsBlocks[i]
    }
  }

  // Build result
  const gameEndEvent = events.find((e) => e.type === "game_end")
  let result: GameResult | null = null
  if (gameEndEvent && gameEndEvent.type === "game_end") {
    result = {
      winner: gameEndEvent.winner.name,
      loser: gameEndEvent.loser.name,
      conceded: gameEndEvent.conceded,
    }
  }

  // Detect local player
  const gameStartEvent = events.find((e) => e.type === "game_start")
  let localPlayer = null
  if (gameStartEvent && gameStartEvent.type === "game_start") {
    // Local player is the one whose cards get SHOW_ENTITY reveals during initial deal
    // For now, we use heuristic: check if any show_entity happened for a specific player
    const players = gameStartEvent.players
    localPlayer = players[0] // default, will be refined by show_entity detection
  }

  return {
    players:
      gameStartEvent?.type === "game_start"
        ? gameStartEvent.players
        : [
            {
              playerId: 1,
              entityId: 0,
              name: metadata.player1Name,
              heroEntity: { id: 0, name: "", cardId: "" },
              heroPowerEntity: { id: 0, name: "", cardId: "" },
              goesFirst: false,
            },
            {
              playerId: 2,
              entityId: 0,
              name: metadata.player2Name,
              heroEntity: { id: 0, name: "", cardId: "" },
              heroPowerEntity: { id: 0, name: "", cardId: "" },
              goesFirst: false,
            },
          ],
    localPlayer,
    gameType: metadata.gameType,
    formatType: metadata.formatType,
    turns,
    events,
    result,
    entities: tracker.snapshotAll(),
    ...(turnOptionsMap ? { turnOptions: turnOptionsMap } : {}),
  }
}

function extractMetadata(lines: string[]): GameMetadata {
  const players: Record<string, string> = {}
  let gameType = ""
  let formatType = ""
  const ptlEntities = new Set<string>()
  const knownNames = new Set<string>()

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
      if (m[1].includes("#")) knownNames.add(m[1])
      continue
    }

    m = line.match(PTL_TAG_CHANGE_RE)
    if (m) {
      ptlEntities.add(m[1])
      continue
    }
  }

  // Collect known battletags for UNKNOWN HUMAN PLAYER resolution
  for (const entity of ptlEntities) {
    if (entity !== "UNKNOWN HUMAN PLAYER" && entity.includes("#")) {
      knownNames.add(entity)
    }
  }

  let player1Name = players["1"] ?? ""
  let player2Name = players["2"] ?? ""

  if (player1Name === "UNKNOWN HUMAN PLAYER") {
    player1Name = resolveUnknownPlayer(player2Name, knownNames)
  } else if (player2Name === "UNKNOWN HUMAN PLAYER") {
    player2Name = resolveUnknownPlayer(player1Name, knownNames)
  }

  return { gameType, formatType, player1Name, player2Name }
}

function resolveUnknownPlayer(
  knownPlayer: string,
  knownNames: Set<string>,
): string {
  for (const name of knownNames) {
    if (name !== knownPlayer) return name
  }
  return "UNKNOWN HUMAN PLAYER"
}

function buildTurns(
  events: GameEvent[],
  snapshots: Map<number, BoardSnapshot>,
): Turn[] {
  const turns: Turn[] = []
  let currentTurn: Turn | null = null

  for (const event of events) {
    if (event.type === "turn_start") {
      const boardState = snapshots.get(event.turnNumber)
      currentTurn = {
        turnNumber: event.turnNumber,
        activePlayer: event.activePlayer,
        mana: event.mana,
        events: [event],
        ...(boardState ? { boardState } : {}),
      }
      turns.push(currentTurn)
    } else if (currentTurn) {
      currentTurn.events.push(event)
    }
  }

  return turns
}
