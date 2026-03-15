import { Command } from "@commander-js/extra-typings"
import fs from "node:fs"

import { configExists, loadConfig } from "@/config"
import { LogsNotFoundError, handleError } from "@/errors"

export const tailCommand = new Command("tail")
  .description("Watch live games in progress")
  .option("--simple", "plain text output (no interactive UI)")
  .action(async (opts, cmd) => {
    const parentOpts = cmd.parent?.opts() as
      | { format?: string; logsDir?: string }
      | undefined

    try {
      let logsDir = parentOpts?.logsDir
      if (!logsDir && configExists()) {
        logsDir = loadConfig().logsDir
      }
      logsDir ??= "/Applications/Hearthstone/Logs/"

      if (!fs.existsSync(logsDir)) {
        throw new LogsNotFoundError(logsDir)
      }

      if (opts.simple) {
        const { runSimpleTail } = await import("@/tail/simple-renderer")
        const tail = runSimpleTail(logsDir)
        process.on("SIGINT", () => {
          tail.stop()
          process.exit(0)
        })
        // Keep process alive
        await new Promise(() => {})
      } else {
        const { render } = await import("ink")
        const { createElement } = await import("react")
        const { default: App } = await import("./components/App")
        render(createElement(App, { logsDir }))
      }
    } catch (err) {
      handleError(err, "text")
    }
  })
