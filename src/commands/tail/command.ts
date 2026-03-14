import { Command } from "@commander-js/extra-typings"

export const tailCommand = new Command("tail")
  .description("Watch live games in progress")
  .action(() => {
    console.log("tail: not yet implemented (coming in Phase 4)")
  })
