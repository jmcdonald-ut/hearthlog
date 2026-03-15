import type { OutputFormat } from "@/types"

export type ErrorCode =
  | "CONFIG_ERROR"
  | "NOT_INITIALIZED"
  | "LOGS_NOT_FOUND"
  | "VALIDATION_ERROR"
  | "SESSION_NOT_FOUND"
  | "GAME_NOT_FOUND"
  | "NO_GAMES_FOUND"
  | "API_KEY_MISSING"
  | "ASSESSMENT_FAILED"

export abstract class AppError extends Error {
  abstract readonly code: ErrorCode
  abstract readonly exitCode: number
  readonly hint?: string

  constructor(message: string, hint?: string) {
    super(message)
    this.name = this.constructor.name
    this.hint = hint
  }
}

export class ConfigError extends AppError {
  readonly code = "CONFIG_ERROR" as const
  readonly exitCode = 3

  constructor(message: string) {
    super(message)
  }
}

export class NotInitializedError extends AppError {
  readonly code = "NOT_INITIALIZED" as const
  readonly exitCode = 3

  constructor() {
    super(
      "hearthlog is not initialized. Run `hearthlog init` first.",
      "This will create ~/.hearthlog/config.json with your settings.",
    )
  }
}

export class LogsNotFoundError extends AppError {
  readonly code = "LOGS_NOT_FOUND" as const
  readonly exitCode = 4

  constructor(path: string) {
    super(
      `Logs directory not found: ${path}`,
      "Set the correct path with --logs-dir or in ~/.hearthlog/config.json",
    )
  }
}

export class ValidationError extends AppError {
  readonly code = "VALIDATION_ERROR" as const
  readonly exitCode = 2

  constructor(message: string) {
    super(message)
  }
}

export class SessionNotFoundError extends AppError {
  readonly code = "SESSION_NOT_FOUND" as const
  readonly exitCode = 4

  constructor(name: string) {
    super(
      `Session not found: ${name}`,
      "Use `hearthlog sessions` to see available sessions.",
    )
  }
}

export class GameNotFoundError extends AppError {
  readonly code = "GAME_NOT_FOUND" as const
  readonly exitCode = 4

  constructor(n: number, total: number) {
    super(
      `Game ${n} not found (${total} game${total !== 1 ? "s" : ""} available)`,
      `Use --game with a number between 1 and ${total}`,
    )
  }
}

export class NoGamesFoundError extends AppError {
  readonly code = "NO_GAMES_FOUND" as const
  readonly exitCode = 4

  constructor() {
    super(
      "No games found in selected sessions.",
      "Make sure the sessions contain Power.log files with game data.",
    )
  }
}

export class ApiKeyMissingError extends AppError {
  readonly code = "API_KEY_MISSING" as const
  readonly exitCode = 3

  constructor() {
    super(
      "Anthropic API key is required for game assessment",
      "Set ANTHROPIC_API_KEY env var or add anthropicApiKey to ~/.hearthlog/config.json",
    )
  }
}

export class AssessmentFailedError extends AppError {
  readonly code = "ASSESSMENT_FAILED" as const
  readonly exitCode = 5

  constructor(message: string) {
    super(`Assessment failed: ${message}`)
  }
}

export function handleError(err: unknown, format: OutputFormat): never {
  if (err instanceof AppError) {
    if (format === "json") {
      console.log(
        JSON.stringify({
          success: false,
          error: err.message,
          code: err.code,
          ...(err.hint ? { hint: err.hint } : {}),
        }),
      )
    } else {
      console.error(`Error: ${err.message}`)
      if (err.hint) {
        console.error(`Hint: ${err.hint}`)
      }
    }
    process.exit(err.exitCode)
  }

  const message = err instanceof Error ? err.message : String(err)
  if (format === "json") {
    console.log(JSON.stringify({ success: false, error: message }))
  } else {
    console.error(`Error: ${message}`)
  }
  process.exit(1)
}
