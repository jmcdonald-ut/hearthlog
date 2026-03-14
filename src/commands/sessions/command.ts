import { Command } from "@commander-js/extra-typings"
import fs from "node:fs"

import { configExists, loadConfig } from "@/config"
import { LogsNotFoundError, handleError } from "@/errors"
import { formatOutput, resolveFormat } from "@/output"
import { discoverSessions } from "@/sessions/discovery"

export const sessionsCommand = new Command("sessions")
  .description("List Hearthstone sessions")
  .action((_opts, cmd) => {
    const parentOpts = cmd.parent?.opts() as
      | { format?: string; logsDir?: string }
      | undefined
    const format = resolveFormat(parentOpts?.format)

    try {
      let logsDir = parentOpts?.logsDir
      if (!logsDir && configExists()) {
        logsDir = loadConfig().logsDir
      }
      logsDir ??= "/Applications/Hearthstone/Logs/"

      if (!fs.existsSync(logsDir)) {
        throw new LogsNotFoundError(logsDir)
      }

      const sessions = discoverSessions(logsDir)

      if (formatOutput(format, sessions)) return

      if (sessions.length === 0) {
        console.log("No sessions found.")
        return
      }

      for (const session of sessions) {
        const date = session.timestamp.toLocaleDateString()
        const time = session.timestamp.toLocaleTimeString()
        const gameInfo = session.hasPowerLog
          ? `${session.gameCount} game${session.gameCount !== 1 ? "s" : ""}`
          : "(no games played)"
        console.log(`${date} ${time}  ${session.dirName}  ${gameInfo}`)

        for (const game of session.games) {
          const result = game.result
            ? `${game.result.winner} won${game.result.conceded ? " (concede)" : ""}`
            : "incomplete"
          console.log(
            `  Game ${game.gameNumber}: ${game.player1} vs ${game.player2} — ${result}`,
          )
        }
      }
    } catch (err) {
      handleError(err, format)
    }
  })
