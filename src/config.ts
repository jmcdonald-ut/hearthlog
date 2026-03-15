import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { z } from "zod"

import { ConfigError, NotInitializedError } from "@/errors"

const DEFAULT_LOGS_DIR = "/Applications/Hearthstone/Logs/"

const configSchema = z.object({
  battletag: z.string().default(""),
  logsDir: z.string().min(1),
  anthropicApiKey: z.string().optional(),
})

export type Config = z.infer<typeof configSchema>

export function getConfigDir(configDir?: string): string {
  return configDir ?? path.join(os.homedir(), ".hearthlog")
}

function getConfigPath(configDir?: string): string {
  return path.join(getConfigDir(configDir), "config.json")
}

export function configExists(configDir?: string): boolean {
  return fs.existsSync(getConfigPath(configDir))
}

export function loadConfig(configDir?: string): Config {
  const configPath = getConfigPath(configDir)
  if (!fs.existsSync(configPath)) {
    throw new NotInitializedError()
  }

  const raw: unknown = JSON.parse(fs.readFileSync(configPath, "utf-8"))
  const result = configSchema.safeParse(raw)
  if (!result.success) {
    throw new ConfigError(`Invalid config: ${result.error.message}`)
  }
  return result.data
}

export function resolveApiKey(configDir?: string): string | undefined {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY
  if (configExists(configDir)) return loadConfig(configDir).anthropicApiKey
  return undefined
}

export function createConfig(
  overrides?: { battletag?: string; logsDir?: string },
  configDir?: string,
): Config {
  const dir = getConfigDir(configDir)
  const configPath = path.join(dir, "config.json")

  if (fs.existsSync(configPath)) {
    throw new ConfigError(
      "Config already exists. Edit ~/.hearthlog/config.json directly.",
    )
  }

  const config: Config = {
    battletag: overrides?.battletag ?? "",
    logsDir: overrides?.logsDir ?? DEFAULT_LOGS_DIR,
  }

  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n")
  return config
}
