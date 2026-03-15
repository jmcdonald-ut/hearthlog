import { afterEach, describe, expect, it } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

import {
  configExists,
  createConfig,
  getConfigDir,
  loadConfig,
  resolveApiKey,
} from "@/config"

function makeTmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "hearthlog-test-"))
}

let tmpDirs: string[] = []

afterEach(() => {
  for (const dir of tmpDirs) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
  tmpDirs = []
})

function createTmpDir(): string {
  const dir = makeTmpDir()
  tmpDirs.push(dir)
  return dir
}

describe("getConfigDir", () => {
  it("returns custom dir when provided", () => {
    expect(getConfigDir("/custom/dir")).toBe("/custom/dir")
  })

  it("returns default ~/.hearthlog when not provided", () => {
    expect(getConfigDir()).toBe(path.join(os.homedir(), ".hearthlog"))
  })
})

describe("configExists", () => {
  it("returns false for non-existent config", () => {
    const tmpDir = createTmpDir()
    expect(configExists(tmpDir)).toBe(false)
  })

  it("returns true for existing config", () => {
    const tmpDir = createTmpDir()
    fs.writeFileSync(path.join(tmpDir, "config.json"), "{}")
    expect(configExists(tmpDir)).toBe(true)
  })
})

describe("createConfig", () => {
  it("creates config with defaults", () => {
    const tmpDir = createTmpDir()
    const config = createConfig({}, tmpDir)
    expect(config.logsDir).toBe("/Applications/Hearthstone/Logs/")
    expect(config.battletag).toBe("")
    expect(fs.existsSync(path.join(tmpDir, "config.json"))).toBe(true)
  })

  it("creates config with overrides", () => {
    const tmpDir = createTmpDir()
    const config = createConfig(
      { battletag: "test#1234", logsDir: "/custom/logs/" },
      tmpDir,
    )
    expect(config.battletag).toBe("test#1234")
    expect(config.logsDir).toBe("/custom/logs/")
  })

  it("creates nested directories", () => {
    const tmpDir = createTmpDir()
    const nested = path.join(tmpDir, "deep", "nested")
    createConfig({}, nested)
    expect(fs.existsSync(path.join(nested, "config.json"))).toBe(true)
  })

  it("throws if config already exists", () => {
    const tmpDir = createTmpDir()
    createConfig({}, tmpDir)
    expect(() => createConfig({}, tmpDir)).toThrow("Config already exists")
  })
})

describe("loadConfig", () => {
  it("loads valid config", () => {
    const tmpDir = createTmpDir()
    createConfig({ battletag: "test#1234" }, tmpDir)
    const config = loadConfig(tmpDir)
    expect(config.battletag).toBe("test#1234")
    expect(config.logsDir).toBe("/Applications/Hearthstone/Logs/")
  })

  it("throws NotInitializedError if config missing", () => {
    const tmpDir = createTmpDir()
    expect(() => loadConfig(tmpDir)).toThrow("hearthlog is not initialized")
  })

  it("throws ConfigError for invalid config", () => {
    const tmpDir = createTmpDir()
    fs.writeFileSync(
      path.join(tmpDir, "config.json"),
      JSON.stringify({ battletag: "x", logsDir: "" }),
    )
    expect(() => loadConfig(tmpDir)).toThrow()
  })

  it("defaults battletag to empty string if missing", () => {
    const tmpDir = createTmpDir()
    fs.writeFileSync(
      path.join(tmpDir, "config.json"),
      JSON.stringify({ logsDir: "/some/path/" }),
    )
    const config = loadConfig(tmpDir)
    expect(config.battletag).toBe("")
    expect(config.logsDir).toBe("/some/path/")
  })
})

describe("resolveApiKey", () => {
  const origKey = process.env.ANTHROPIC_API_KEY

  afterEach(() => {
    if (origKey !== undefined) {
      process.env.ANTHROPIC_API_KEY = origKey
    } else {
      delete process.env.ANTHROPIC_API_KEY
    }
  })

  it("returns env var when set", () => {
    process.env.ANTHROPIC_API_KEY = "sk-test-env"
    expect(resolveApiKey()).toBe("sk-test-env")
  })

  it("returns config value when env var is unset", () => {
    delete process.env.ANTHROPIC_API_KEY
    const tmpDir = createTmpDir()
    fs.writeFileSync(
      path.join(tmpDir, "config.json"),
      JSON.stringify({ logsDir: "/logs/", anthropicApiKey: "sk-test-config" }),
    )
    expect(resolveApiKey(tmpDir)).toBe("sk-test-config")
  })

  it("returns undefined when neither env var nor config exists", () => {
    delete process.env.ANTHROPIC_API_KEY
    const tmpDir = createTmpDir()
    expect(resolveApiKey(tmpDir)).toBeUndefined()
  })
})
