import { Command } from "@commander-js/extra-typings"
import fs from "node:fs"

import { assessGame } from "@/assess/agent"
import { formatAssessmentJson, formatAssessmentText } from "@/assess/format"
import { configExists, loadConfig, resolveApiKey } from "@/config"
import {
  ApiKeyMissingError,
  AssessmentFailedError,
  GameNotFoundError,
  LogsNotFoundError,
  NoGamesFoundError,
  SessionNotFoundError,
  handleError,
} from "@/errors"
import { resolveFormat } from "@/output"
import { discoverSessions, loadSessionGames } from "@/sessions/discovery"

export const assessCommand = new Command("assess")
  .description("AI-powered turn-by-turn game analysis")
  .option("--session <name>", "specific session directory name")
  .option("--game <number>", "specific game number (1-indexed)")
  .action(async (opts, cmd) => {
    const parentOpts = cmd.parent?.opts() as
      | { format?: string; logsDir?: string }
      | undefined
    const format = resolveFormat(parentOpts?.format)

    try {
      // Resolve API key
      const apiKey = resolveApiKey()
      if (!apiKey) {
        throw new ApiKeyMissingError()
      }

      // Resolve logs directory
      let logsDir = parentOpts?.logsDir
      if (!logsDir && configExists()) {
        logsDir = loadConfig().logsDir
      }
      logsDir ??= "/Applications/Hearthstone/Logs/"

      if (!fs.existsSync(logsDir)) {
        throw new LogsNotFoundError(logsDir)
      }

      // Discover sessions
      let sessions = discoverSessions(logsDir)

      if (opts.session) {
        sessions = sessions.filter((s) => s.dirName === opts.session)
        if (sessions.length === 0) {
          throw new SessionNotFoundError(opts.session)
        }
      }

      const targetSession = sessions[0]
      if (!targetSession) {
        throw new NoGamesFoundError()
      }

      // Load games
      let games = loadSessionGames(targetSession)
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
      } else {
        // Default to latest game
        games = [games[games.length - 1]]
      }

      const game = games[0]

      // Progress on stderr
      const playerTurns = game.turns.filter(
        (t) =>
          t.activePlayer.id === game.localPlayer?.entityId ||
          t.activePlayer.name === game.localPlayer?.name,
      )
      process.stderr.write(
        `Analyzing ${playerTurns.length} turns for ${game.localPlayer?.name ?? game.players[0].name}...\n`,
      )

      // Run assessment
      const assessment = await assessGame(game, apiKey)

      // Output
      if (format === "json") {
        console.log(JSON.stringify(formatAssessmentJson(assessment), null, 2))
      } else {
        console.log(formatAssessmentText(assessment, game))
      }
    } catch (err) {
      if (err instanceof AssessmentFailedError) {
        handleError(err, format)
      }
      handleError(err, format)
    }
  })
