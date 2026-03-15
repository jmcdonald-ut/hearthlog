import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test"

import {
  ApiKeyMissingError,
  AppError,
  AssessmentFailedError,
  ConfigError,
  GameNotFoundError,
  LogsNotFoundError,
  NoGamesFoundError,
  NotInitializedError,
  SessionNotFoundError,
  ValidationError,
  handleError,
} from "@/errors"

describe("ConfigError", () => {
  it("has correct code and exit code", () => {
    const err = new ConfigError("bad config")
    expect(err.code).toBe("CONFIG_ERROR")
    expect(err.exitCode).toBe(3)
    expect(err.message).toBe("bad config")
    expect(err.name).toBe("ConfigError")
    expect(err.hint).toBeUndefined()
  })
})

describe("NotInitializedError", () => {
  it("has correct code, exit code, and hint", () => {
    const err = new NotInitializedError()
    expect(err.code).toBe("NOT_INITIALIZED")
    expect(err.exitCode).toBe(3)
    expect(err.message).toContain("hearthlog is not initialized")
    expect(err.hint).toContain("~/.hearthlog/config.json")
  })
})

describe("LogsNotFoundError", () => {
  it("has correct code, exit code, and hint", () => {
    const err = new LogsNotFoundError("/bad/path")
    expect(err.code).toBe("LOGS_NOT_FOUND")
    expect(err.exitCode).toBe(4)
    expect(err.message).toContain("/bad/path")
    expect(err.hint).toContain("--logs-dir")
  })
})

describe("ValidationError", () => {
  it("has correct code and exit code", () => {
    const err = new ValidationError("invalid input")
    expect(err.code).toBe("VALIDATION_ERROR")
    expect(err.exitCode).toBe(2)
    expect(err.message).toBe("invalid input")
  })
})

describe("SessionNotFoundError", () => {
  it("has correct code, exit code, and hint", () => {
    const err = new SessionNotFoundError("Hearthstone_2026_03_14")
    expect(err.code).toBe("SESSION_NOT_FOUND")
    expect(err.exitCode).toBe(4)
    expect(err.message).toContain("Hearthstone_2026_03_14")
    expect(err.hint).toContain("hearthlog sessions")
  })
})

describe("GameNotFoundError", () => {
  it("has correct code, exit code, and hint", () => {
    const err = new GameNotFoundError(5, 3)
    expect(err.code).toBe("GAME_NOT_FOUND")
    expect(err.exitCode).toBe(4)
    expect(err.message).toContain("Game 5 not found")
    expect(err.message).toContain("3 games available")
    expect(err.hint).toContain("1 and 3")
  })

  it("uses singular for 1 game", () => {
    const err = new GameNotFoundError(2, 1)
    expect(err.message).toContain("1 game available")
  })
})

describe("NoGamesFoundError", () => {
  it("has correct code, exit code, and hint", () => {
    const err = new NoGamesFoundError()
    expect(err.code).toBe("NO_GAMES_FOUND")
    expect(err.exitCode).toBe(4)
    expect(err.message).toContain("No games found")
    expect(err.hint).toContain("Power.log")
  })
})

describe("ApiKeyMissingError", () => {
  it("has correct code, exit code, and hint", () => {
    const err = new ApiKeyMissingError()
    expect(err.code).toBe("API_KEY_MISSING")
    expect(err.exitCode).toBe(3)
    expect(err.message).toContain("Anthropic API key")
    expect(err.hint).toContain("ANTHROPIC_API_KEY")
  })
})

describe("AssessmentFailedError", () => {
  it("has correct code and exit code", () => {
    const err = new AssessmentFailedError("timeout")
    expect(err.code).toBe("ASSESSMENT_FAILED")
    expect(err.exitCode).toBe(5)
    expect(err.message).toContain("Assessment failed: timeout")
  })
})

describe("AppError", () => {
  it("is an abstract class with proper inheritance", () => {
    const err = new ConfigError("test")
    expect(err).toBeInstanceOf(AppError)
    expect(err).toBeInstanceOf(Error)
  })
})

describe("handleError", () => {
  let exitSpy: ReturnType<typeof spyOn>
  let errorSpy: ReturnType<typeof spyOn>
  let logSpy: ReturnType<typeof spyOn>

  beforeEach(() => {
    exitSpy = spyOn(process, "exit").mockImplementation(() => {
      throw new Error("process.exit")
    })
    errorSpy = spyOn(console, "error").mockImplementation(() => {})
    logSpy = spyOn(console, "log").mockImplementation(() => {})
  })

  afterEach(() => {
    exitSpy.mockRestore()
    errorSpy.mockRestore()
    logSpy.mockRestore()
  })

  it("handles AppError in text format", () => {
    try {
      handleError(new NotInitializedError(), "text")
    } catch {
      // expected — mock process.exit throws
    }

    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("hearthlog is not initialized"),
    )
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("Hint:"))
    expect(exitSpy).toHaveBeenCalledWith(3)
  })

  it("handles AppError without hint in text format", () => {
    try {
      handleError(new ConfigError("bad"), "text")
    } catch {
      // expected
    }

    expect(errorSpy).toHaveBeenCalledWith("Error: bad")
    expect(errorSpy).toHaveBeenCalledTimes(1)
    expect(exitSpy).toHaveBeenCalledWith(3)
  })

  it("handles AppError in json format", () => {
    try {
      handleError(new LogsNotFoundError("/bad"), "json")
    } catch {
      // expected
    }

    const output = JSON.parse(logSpy.mock.calls[0][0] as string) as {
      success: boolean
      code: string
      hint: string
    }
    expect(output.success).toBe(false)
    expect(output.code).toBe("LOGS_NOT_FOUND")
    expect(output.hint).toBeDefined()
    expect(exitSpy).toHaveBeenCalledWith(4)
  })

  it("handles generic errors in text format", () => {
    try {
      handleError(new Error("something broke"), "text")
    } catch {
      // expected
    }

    expect(errorSpy).toHaveBeenCalledWith("Error: something broke")
    expect(exitSpy).toHaveBeenCalledWith(1)
  })

  it("handles non-Error values", () => {
    try {
      handleError("string error", "text")
    } catch {
      // expected
    }

    expect(errorSpy).toHaveBeenCalledWith("Error: string error")
    expect(exitSpy).toHaveBeenCalledWith(1)
  })

  it("handles generic error in json format", () => {
    try {
      handleError(new Error("boom"), "json")
    } catch {
      // expected
    }

    const output = JSON.parse(logSpy.mock.calls[0][0] as string) as {
      success: boolean
      error: string
    }
    expect(output.success).toBe(false)
    expect(output.error).toBe("boom")
    expect(exitSpy).toHaveBeenCalledWith(1)
  })
})
