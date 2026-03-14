import { Command } from "@commander-js/extra-typings"

import { createConfig } from "@/config"
import { handleError } from "@/errors"
import { resolveFormat } from "@/output"

export const initCommand = new Command("init")
  .description("Initialize hearthlog configuration")
  .option("--battletag <tag>", "your battletag (e.g., Player#1234)")
  .option("--logs-dir <path>", "path to Hearthstone logs directory")
  .action((opts, cmd) => {
    const parentOpts = cmd.parent?.opts() as { format?: string } | undefined
    const format = resolveFormat(parentOpts?.format)

    try {
      const config = createConfig({
        battletag: opts.battletag,
        logsDir: opts.logsDir,
      })

      if (format === "json") {
        console.log(JSON.stringify({ success: true, config }, null, 2))
      } else {
        console.log("Configuration created at ~/.hearthlog/config.json")
        if (config.battletag) {
          console.log(`  Battletag: ${config.battletag}`)
        }
        console.log(`  Logs dir:  ${config.logsDir}`)
      }
    } catch (err) {
      handleError(err, format)
    }
  })
