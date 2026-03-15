# hearthlog

CLI tool for parsing, transforming, and analyzing Hearthstone game logs.

## Tech Stack

- **Runtime**: Bun
- **Language**: TypeScript (strict mode)
- **CLI**: Commander.js with @commander-js/extra-typings
- **Validation**: Zod v4
- **Linting**: ESLint 9 (flat config) + typescript-eslint + boundaries plugin
- **Formatting**: Prettier (no semicolons) + @trivago import sorting
- **AI Agent**: Mastra (`@mastra/core`) for game assessment

## Dev Commands

```bash
bun test              # Run tests with coverage
bun run typecheck     # TypeScript type checking
bun run lint          # ESLint
bun run format:check  # Prettier check
bun run format        # Prettier write
bun run build         # Compile to build/hearthlog
```

## Project Structure

```
src/
  cli.ts                          # Entry point
  types.ts                        # SessionInfo, GameInfo, GameResult, OutputFormat, Game, GameEvent, EntityState, etc.
  errors.ts                       # AppError hierarchy
  output.ts                       # Output format helpers
  config.ts                       # ~/.hearthlog/config.json management
  commands/
    hearthlog.ts                  # Root command (global opts: --format, --logs-dir, --player)
    init/command.ts               # Create config file
    sessions/command.ts           # List sessions
    tail/command.ts               # Stub (Phase 4)
    transform/command.ts          # Transform logs to text/JSON (--session, --game, --all)
    assess/command.ts             # AI-powered game analysis (--session, --game)
  parser/
    types.ts                      # Internal types (LogLine, BlockNode, ParsedEntityRef)
    tokenizer.ts                  # Line filtering + parsing + entity ref parsing
    block-parser.ts               # Block tree construction (BLOCK_START/END nesting)
    entity-tracker.ts             # Mutable entity state machine
    event-extractor.ts            # Block tree + entity state → GameEvent[]
    event-processor.ts            # Streaming event processor with turn snapshots
    game-parser.ts                # Orchestrator: split games, run pipeline
    options-parser.ts             # DebugPrintOptions parsing (available actions per turn)
  formatter/
    text.ts                       # Game -> human-readable text
    json.ts                       # Game -> clean JSON (strips entities/localPlayer/turnOptions)
  assess/
    types.ts                      # Assessment Zod schemas (GameAssessment, TurnAssessment)
    game-data.ts                  # Pure functions: Game → tool-friendly data for agent
    agent.ts                      # Mastra agent + tool definitions + assessGame()
    format.ts                     # Text + JSON assessment formatters
  sessions/
    discovery.ts                  # Session directory scanning + loadSessionGames()
    parser.ts                     # Power.log game boundary extraction (lightweight)
```

## CLI Commands

```bash
hearthlog init --battletag <tag> [--logs-dir <path>]
hearthlog sessions [--format json]
hearthlog transform [--session <name>] [--game <n>] [--all] [--format json]
hearthlog tail          # not yet implemented
hearthlog assess [--session <name>] [--game <n>] [--format json]
```

## Architecture

- **Config**: Global at `~/.hearthlog/config.json` (not per-project — Hearthstone is system-wide)
- **Path aliases**: `@/*` -> `src/*`, `@commands/*` -> `src/commands/*`
- **Boundary rules**: Commands cannot import from other commands
- **AI Agent**: Mastra framework (`@mastra/core`) for `assess` command. Agent uses tools to query structured game data.
- **API Key**: `ANTHROPIC_API_KEY` env var or `anthropicApiKey` in `~/.hearthlog/config.json`

## Power.log Parsing

Two parsers exist:
- **`src/sessions/parser.ts`** — lightweight session-level metadata (player names, win/loss, game type). Used by `sessions` command.
- **`src/parser/`** — deep parser producing structured `Game` objects with full event history. 5-stage pipeline: Raw lines → Tokenizer → Block Parser → Entity Tracker → Event Extractor → Game.

Only parse lines from `GameState.DebugPrintPower()` and `GameState.DebugPrintGame()`. Ignore `PowerTaskList.DebugPrintPower()` for game counting (only used for resolving UNKNOWN HUMAN PLAYER names).

Game boundaries are delimited by `CREATE_GAME` events. Player names come from `DebugPrintGame() - PlayerID=N, PlayerName=<tag>`. Results from `TAG_CHANGE Entity=<tag> tag=PLAYSTATE value=WON|LOST|CONCEDED`.

Log lines may have trailing whitespace — all regexes use `\s*$` anchors. Line regex strips the mandatory space after `- ` before counting indent.

UNKNOWN HUMAN PLAYER resolution uses battletags found in PowerTaskList TAG_CHANGE entities and GameState PLAYSTATE WON/LOST/CONCEDED entities.

Entity references in BLOCK_START use complex format with nested brackets — parse using `id=(\d+)` as the unambiguous anchor.

## Conventions

- No semicolons (Prettier config)
- Type imports: `import type { Foo } from "bar"`
- Co-located tests: `foo.ts` -> `foo.test.ts`
- 90% coverage threshold
- Tests use inline fixtures (no fixture files)
- All config/discovery functions accept optional injection params for testing
