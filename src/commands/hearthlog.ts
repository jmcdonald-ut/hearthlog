import { Command } from "@commander-js/extra-typings"

export const hearthlogCommand = new Command("hearthlog")
  .description("Parse, transform, and analyze Hearthstone game logs")
  .version("0.1.0")
  .option("--format <format>", "output format (text or json)", "text")
  .option("--logs-dir <path>", "path to Hearthstone logs directory")
  .option("--player <battletag>", "your battletag")
