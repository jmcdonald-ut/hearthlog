// We test the tool functions directly since calling the actual agent requires an API key.
// The agent integration is tested via manual E2E.
import {
  getAvailableActions,
  getGameSummary,
  getPlayedActions,
  getTurnOutcome,
  getTurnState,
} from "./game-data"
import { describe, expect, it } from "bun:test"

import type { Game } from "@/types"

function makeTestGame(): Game {
  return {
    players: [
      {
        playerId: 1,
        entityId: 2,
        name: "Alice#1234",
        heroEntity: { id: 68, name: "Jaina Proudmoore", cardId: "HERO_08" },
        heroPowerEntity: { id: 69, name: "Fireblast", cardId: "CS2_034" },
        goesFirst: true,
      },
      {
        playerId: 2,
        entityId: 3,
        name: "Bob#5678",
        heroEntity: {
          id: 70,
          name: "Garrosh Hellscream",
          cardId: "HERO_01",
        },
        heroPowerEntity: { id: 71, name: "Armor Up!", cardId: "CS2_102" },
        goesFirst: false,
      },
    ],
    localPlayer: {
      playerId: 1,
      entityId: 2,
      name: "Alice#1234",
      heroEntity: { id: 68, name: "Jaina Proudmoore", cardId: "HERO_08" },
      heroPowerEntity: { id: 69, name: "Fireblast", cardId: "CS2_034" },
      goesFirst: true,
    },
    gameType: "GT_RANKED",
    formatType: "FT_STANDARD",
    turns: [
      {
        turnNumber: 1,
        activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
        mana: 1,
        events: [
          {
            type: "turn_start",
            timestamp: "14:28:12",
            turn: 1,
            turnNumber: 1,
            activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
            mana: 1,
          },
        ],
        boardState: {
          entities: {
            68: {
              id: 68,
              name: "Jaina Proudmoore",
              cardId: "HERO_08",
              zone: "PLAY",
              controller: 1,
              cardType: "HERO",
              attack: 0,
              health: 30,
              damage: 0,
              cost: 0,
              exhausted: false,
              zonePosition: 0,
            },
          },
        },
      },
      {
        turnNumber: 2,
        activePlayer: { id: 3, name: "Bob#5678", cardId: "" },
        mana: 1,
        events: [
          {
            type: "turn_start",
            timestamp: "14:28:30",
            turn: 2,
            turnNumber: 2,
            activePlayer: { id: 3, name: "Bob#5678", cardId: "" },
            mana: 1,
          },
        ],
      },
    ],
    events: [],
    result: { winner: "Alice#1234", loser: "Bob#5678", conceded: false },
    entities: {},
    turnOptions: {
      1: {
        id: 1,
        options: [
          {
            index: 0,
            type: "END_TURN",
            mainEntity: null,
            error: "NONE",
            targets: [],
          },
        ],
      },
    },
  }
}

describe("assessment tool functions", () => {
  it("getGameSummary returns correct data", () => {
    const game = makeTestGame()
    const summary = getGameSummary(game)
    expect(summary.localPlayer).toBe("Alice#1234")
    expect(summary.totalTurns).toBe(2)
    expect(summary.result?.winner).toBe("Alice#1234")
  })

  it("getTurnState returns state for valid turn", () => {
    const game = makeTestGame()
    const state = getTurnState(game, 1)
    expect(state).not.toBeNull()
    expect(state!.player.heroHealth).toBe(30)
  })

  it("getAvailableActions returns options", () => {
    const game = makeTestGame()
    const actions = getAvailableActions(game, 1)
    expect(actions).toHaveLength(1)
    expect(actions[0].type).toBe("END_TURN")
  })

  it("getPlayedActions returns empty for turn with no plays", () => {
    const game = makeTestGame()
    const actions = getPlayedActions(game, 1)
    expect(actions).toHaveLength(0)
  })

  it("getTurnOutcome returns empty outcome for peaceful turn", () => {
    const game = makeTestGame()
    const outcome = getTurnOutcome(game, 1)
    expect(outcome).not.toBeNull()
    expect(outcome!.deaths).toHaveLength(0)
    expect(outcome!.damageDealt).toHaveLength(0)
  })
})
