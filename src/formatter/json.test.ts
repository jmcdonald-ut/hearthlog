import { formatGameJson } from "./json"
import { describe, expect, it } from "bun:test"

import type { Game } from "@/types"

function makeGame(overrides?: Partial<Game>): Game {
  return {
    players: [
      {
        playerId: 1,
        entityId: 2,
        name: "Alice#1234",
        heroEntity: { id: 64, name: "Jaina Proudmoore", cardId: "HERO_08" },
        heroPowerEntity: { id: 65, name: "Fireblast", cardId: "HERO_08bp" },
        goesFirst: true,
      },
      {
        playerId: 2,
        entityId: 3,
        name: "Bob#5678",
        heroEntity: { id: 66, name: "Garrosh Hellscream", cardId: "HERO_01" },
        heroPowerEntity: { id: 67, name: "Armor Up!", cardId: "HERO_01bp" },
        goesFirst: false,
      },
    ],
    localPlayer: null,
    gameType: "GT_RANKED",
    formatType: "FT_STANDARD",
    turns: [],
    events: [],
    result: { winner: "Alice#1234", loser: "Bob#5678", conceded: false },
    entities: {
      1: {
        id: 1,
        name: "GameEntity",
        cardId: "",
        zone: "PLAY",
        controller: 0,
        cardType: "GAME",
        attack: 0,
        health: 0,
        damage: 0,
        cost: 0,
        exhausted: false,
        zonePosition: 0,
      },
    },
    ...overrides,
  }
}

describe("formatGameJson", () => {
  it("strips entities from output", () => {
    const game = makeGame()
    const result = formatGameJson(game) as Record<string, unknown>
    expect(result.entities).toBeUndefined()
  })

  it("strips localPlayer from output", () => {
    const game = makeGame()
    const result = formatGameJson(game) as Record<string, unknown>
    expect(result.localPlayer).toBeUndefined()
  })

  it("preserves players", () => {
    const game = makeGame()
    const result = formatGameJson(game) as Record<string, unknown>
    expect(result.players).toEqual(game.players)
  })

  it("preserves gameType and formatType", () => {
    const game = makeGame()
    const result = formatGameJson(game) as Record<string, unknown>
    expect(result.gameType).toBe("GT_RANKED")
    expect(result.formatType).toBe("FT_STANDARD")
  })

  it("preserves turns and events", () => {
    const game = makeGame()
    const result = formatGameJson(game) as Record<string, unknown>
    expect(result.turns).toEqual([])
    expect(result.events).toEqual([])
  })

  it("preserves result", () => {
    const game = makeGame()
    const result = formatGameJson(game) as Record<string, unknown>
    expect(result.result).toEqual({
      winner: "Alice#1234",
      loser: "Bob#5678",
      conceded: false,
    })
  })
})
