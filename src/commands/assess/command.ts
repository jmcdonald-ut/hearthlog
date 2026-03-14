import { Command } from "@commander-js/extra-typings"

export const assessCommand = new Command("assess")
  .description("Analyze game performance and statistics")
  .action(() => {
    console.log("assess: not yet implemented (coming in Phase 3)")
  })
