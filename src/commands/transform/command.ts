import { Command } from "@commander-js/extra-typings"

export const transformCommand = new Command("transform")
  .description("Transform game logs into structured data")
  .action(() => {
    console.log("transform: not yet implemented (coming in Phase 2)")
  })
