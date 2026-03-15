import { LogFileWatcher } from "./file-watcher"
import { SessionWatcher } from "./session-watcher"

import {
  formatEntityName,
  formatEvent,
  formatFormatType,
  formatGameType,
} from "@/formatter/text"
import { StreamingParser } from "@/parser/streaming-parser"
import type { GameEvent } from "@/types"

export function formatStreamingEvent(event: GameEvent): string | null {
  switch (event.type) {
    case "game_start": {
      const p1 = event.players[0].name
      const p2 = event.players[1].name
      const gt = formatGameType(event.gameType)
      const ft = formatFormatType(event.formatType)
      return `\n=== NEW GAME: ${p1} vs ${p2} (${gt} ${ft}) ===`
    }
    case "turn_start": {
      const player = formatEntityName(event.activePlayer)
      return `\n--- Turn ${event.turnNumber} (${player}) [${event.mana} mana] ---`
    }
    case "game_end": {
      const winner = formatEntityName(event.winner)
      const concede = event.conceded
        ? ` (${formatEntityName(event.loser)} conceded)`
        : ""
      return `\n=== GAME OVER: ${winner} wins!${concede} ===`
    }
    case "mulligan":
    case "card_played":
    case "attack":
    case "hero_power_used":
    case "card_drawn":
    case "entity_died":
      return formatEvent(event)
  }
}

export function runSimpleTail(logsDir: string): { stop: () => void } {
  const parser = new StreamingParser((event) => {
    const line = formatStreamingEvent(event)
    if (line) {
      console.log(line)
    }
  })

  let fileWatcher: LogFileWatcher | null = null

  const sessionWatcher = new SessionWatcher(logsDir, (powerLogPath, name) => {
    console.log(`\nWatching session: ${name}`)
    if (fileWatcher) {
      fileWatcher.switchFile(powerLogPath)
    } else {
      fileWatcher = new LogFileWatcher(
        powerLogPath,
        (lines) => {
          for (const line of lines) {
            parser.pushLine(line)
          }
        },
        () => {
          parser.reset()
        },
      )
      fileWatcher.start()
    }
  })

  console.log("Waiting for Hearthstone session...")
  sessionWatcher.start()

  return {
    stop: () => {
      sessionWatcher.stop()
      fileWatcher?.stop()
    },
  }
}
