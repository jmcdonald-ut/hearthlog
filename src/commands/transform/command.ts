import { Command } from "@commander-js/extra-typings"
import fs from "node:fs"

import { configExists, loadConfig } from "@/config"
import {
  GameNotFoundError,
  LogsNotFoundError,
  NoGamesFoundError,
  SessionNotFoundError,
  handleError,
} from "@/errors"
import { formatGameJson } from "@/formatter/json"
import { formatGameText } from "@/formatter/text"
import { resolveFormat } from "@/output"
import { discoverSessions, loadSessionGames } from "@/sessions/discovery"
import type { Game } from "@/types"

export const transformCommand = new Command("transform")
  .description("Transform game logs into structured data")
  .option("--session <name>", "specific session directory name")
  .option("--game <number>", "specific game number (1-indexed)")
  .option("--all", "all games from all sessions")
  .action((opts, cmd) => {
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

      let sessions = discoverSessions(logsDir)

      if (opts.session) {
        sessions = sessions.filter((s) => s.dirName === opts.session)
        if (sessions.length === 0) {
          throw new SessionNotFoundError(opts.session)
        }
      }

      let games: Game[] = []

      if (opts.all) {
        for (const session of sessions) {
          games.push(...loadSessionGames(session))
        }
      } else {
        const targetSession = sessions[0]
        if (!targetSession) {
          throw new NoGamesFoundError()
        }
        games = loadSessionGames(targetSession)
      }

      if (games.length === 0) {
        throw new NoGamesFoundError()
      }

      if (opts.game) {
        const gameNum = parseInt(opts.game, 10)
        if (isNaN(gameNum) || gameNum < 1 || gameNum > games.length) {
          throw new GameNotFoundError(
            isNaN(gameNum) ? 0 : gameNum,
            games.length,
          )
        }
        games = [games[gameNum - 1]]
      }

      if (format === "json") {
        const data =
          games.length === 1
            ? formatGameJson(games[0])
            : games.map(formatGameJson)
        console.log(JSON.stringify(data, null, 2))
      } else {
        console.log(games.map(formatGameText).join("\n\n"))
      }
    } catch (err) {
      handleError(err, format)
    }
  })
