import {
  getAvailableActions,
  getGameSummary,
  getPlayedActions,
  getTurnOutcome,
  getTurnState,
} from "./game-data"
import { gameAssessmentSchema } from "./types"
import type { GameAssessment } from "./types"
import { Agent } from "@mastra/core/agent"
import { createTool } from "@mastra/core/tools"
import { z } from "zod"

import type { Game } from "@/types"

const SYSTEM_PROMPT = `You are an expert Hearthstone coach analyzing a completed game turn by turn.

Your analysis process for each game:
1. Call getGameSummary first to understand the matchup, result, and the player's turn numbers
2. For each of the local player's turns — use the EXACT turn numbers from playerTurnNumbers in the summary (these are game turn numbers, NOT sequential 1, 2, 3):
   - Call getTurnState with the exact turn number to see the board state
   - Call getAvailableActions with the exact turn number to see what options were available
   - Call getPlayedActions with the exact turn number to see what the player actually did
   - Call getTurnOutcome with the exact turn number to see what happened as a result
3. Grade each turn: optimal / good / suboptimal / mistake
4. For suboptimal/mistake turns: explain what would have been better and why
5. Consider: mana efficiency, tempo, card advantage, board control, threat assessment, lethal detection, win condition alignment
6. Identify key turning points and missed lethals
7. Be specific about card names and board states in your reasoning

IMPORTANT: In Hearthstone, turn numbers alternate between players. The player's turns may be numbered 2, 4, 6, 8... (if going second) or 1, 3, 5, 7... (if going first). Always use the exact turn numbers from playerTurnNumbers — never guess sequential numbers.

Grade definitions:
- optimal: The best or near-best play given available information
- good: A reasonable play, minor improvements possible but unlikely to change the game
- suboptimal: A meaningful mistake that gave up advantage but wasn't game-losing
- mistake: A significant error that likely cost the game or a major advantage (e.g. missed lethal)

Be honest but constructive. Focus on teachable moments.`

function createAssessmentTools(game: Game) {
  return {
    getGameSummary: createTool({
      id: "get-game-summary",
      description:
        "Overview: players, heroes, result, total turns, and playerTurnNumbers (the exact turn numbers to use with other tools)",
      inputSchema: z.object({}),
      execute: () => Promise.resolve(getGameSummary(game)),
    }),
    getTurnState: createTool({
      id: "get-turn-state",
      description:
        "Board state at start of a turn. turnNumber must be an exact game turn number from playerTurnNumbers, not a sequential index.",
      inputSchema: z.object({ turnNumber: z.number() }),
      execute: ({ turnNumber }) =>
        Promise.resolve(getTurnState(game, turnNumber)),
    }),
    getAvailableActions: createTool({
      id: "get-available-actions",
      description:
        "What options the player had (playable cards, valid targets, hero power)",
      inputSchema: z.object({ turnNumber: z.number() }),
      execute: ({ turnNumber }) =>
        Promise.resolve(getAvailableActions(game, turnNumber)),
    }),
    getPlayedActions: createTool({
      id: "get-played-actions",
      description:
        "What the player actually did (cards played, attacks, hero power used)",
      inputSchema: z.object({ turnNumber: z.number() }),
      execute: ({ turnNumber }) =>
        Promise.resolve(getPlayedActions(game, turnNumber)),
    }),
    getTurnOutcome: createTool({
      id: "get-turn-outcome",
      description:
        "Results of the turn: deaths, damage, draws, board state changes",
      inputSchema: z.object({ turnNumber: z.number() }),
      execute: ({ turnNumber }) =>
        Promise.resolve(getTurnOutcome(game, turnNumber)),
    }),
  }
}

export async function assessGame(
  game: Game,
  apiKey: string,
): Promise<GameAssessment> {
  if (!process.env.ANTHROPIC_API_KEY) {
    process.env.ANTHROPIC_API_KEY = apiKey
  }

  const tools = createAssessmentTools(game)
  const agent = new Agent({
    id: "hearthlog-assess",
    name: "Hearthlog Assess",
    instructions: SYSTEM_PROMPT,
    model: "anthropic/claude-sonnet-4-6",
    tools,
  })

  const localName = game.localPlayer?.name ?? game.players[0].name
  const localEntityId = game.localPlayer?.entityId
  const playerTurnNumbers = game.turns
    .filter(
      (t) =>
        t.activePlayer.id === localEntityId ||
        t.activePlayer.name === localName,
    )
    .map((t) => t.turnNumber)

  const result = await agent.generate(
    `Analyze the game played by ${localName}. Their turn numbers are: [${playerTurnNumbers.join(", ")}]. Use these exact turn numbers when calling getTurnState, getAvailableActions, getPlayedActions, and getTurnOutcome.`,
    {
      maxSteps: 60,
      structuredOutput: {
        schema: gameAssessmentSchema,
        model: "anthropic/claude-sonnet-4-6",
      },
    },
  )

  return result.object
}
