import {
  formatEntityName,
  formatFormatType,
  formatGameText,
  formatGameType,
} from "./text"
import { describe, expect, it } from "bun:test"

import type { Game, GameEvent, Turn } from "@/types"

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
    entities: {},
    ...overrides,
  }
}

describe("formatEntityName", () => {
  it("uses name when available", () => {
    expect(
      formatEntityName({ id: 1, name: "Fireball", cardId: "CS2_029" }),
    ).toBe("Fireball")
  })

  it("falls back to cardId", () => {
    expect(formatEntityName({ id: 1, name: "", cardId: "CS2_029" })).toBe(
      "CS2_029",
    )
  })

  it("falls back to Unknown", () => {
    expect(formatEntityName({ id: 1, name: "", cardId: "" })).toBe("Unknown")
  })
})

describe("formatGameType", () => {
  it("maps known game types", () => {
    expect(formatGameType("GT_RANKED")).toBe("Ranked")
    expect(formatGameType("GT_CASUAL")).toBe("Casual")
    expect(formatGameType("GT_ARENA")).toBe("Arena")
  })

  it("passes through unknown types", () => {
    expect(formatGameType("GT_UNKNOWN")).toBe("GT_UNKNOWN")
  })
})

describe("formatFormatType", () => {
  it("maps known format types", () => {
    expect(formatFormatType("FT_STANDARD")).toBe("Standard")
    expect(formatFormatType("FT_WILD")).toBe("Wild")
  })

  it("passes through unknown types", () => {
    expect(formatFormatType("FT_UNKNOWN")).toBe("FT_UNKNOWN")
  })
})

describe("formatGameText", () => {
  it("renders header with game type and format", () => {
    const game = makeGame()
    const text = formatGameText(game)
    expect(text).toContain("=== HEARTHSTONE GAME ===")
    expect(text).toContain("Ranked Standard")
  })

  it("renders player names and heroes", () => {
    const game = makeGame()
    const text = formatGameText(game)
    expect(text).toContain(
      "Alice#1234 (Jaina Proudmoore) vs Bob#5678 (Garrosh Hellscream)",
    )
  })

  it("renders who goes first", () => {
    const game = makeGame()
    const text = formatGameText(game)
    expect(text).toContain("Alice#1234 goes first")
  })

  it("renders game result without concede", () => {
    const game = makeGame()
    const text = formatGameText(game)
    expect(text).toContain("=== GAME OVER ===")
    expect(text).toContain("Alice#1234 wins!")
    expect(text).not.toContain("conceded")
  })

  it("renders game result with concede", () => {
    const game = makeGame({
      result: { winner: "Alice#1234", loser: "Bob#5678", conceded: true },
    })
    const text = formatGameText(game)
    expect(text).toContain("Alice#1234 wins! (Bob#5678 conceded)")
  })

  it("renders game over without result", () => {
    const game = makeGame({ result: null })
    const text = formatGameText(game)
    expect(text).toContain("=== GAME OVER ===")
    expect(text).not.toContain("wins!")
  })

  it("renders card_drawn event with name", () => {
    const turn: Turn = {
      turnNumber: 1,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 1,
      events: [
        {
          type: "card_drawn",
          timestamp: "14:30:00",
          turn: 1,
          player: { id: 2, name: "Alice#1234", cardId: "" },
          card: { id: 10, name: "Northshire Cleric", cardId: "CS2_235" },
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("--- Turn 1 (Alice#1234) [1 mana] ---")
    expect(text).toContain("  Drew Northshire Cleric")
  })

  it("renders card_drawn event without name", () => {
    const turn: Turn = {
      turnNumber: 1,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 1,
      events: [
        {
          type: "card_drawn",
          timestamp: "14:30:00",
          turn: 1,
          player: { id: 3, name: "Bob#5678", cardId: "" },
          card: { id: 0, name: "", cardId: "" },
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("  Drew a card")
  })

  it("renders card_played event", () => {
    const turn: Turn = {
      turnNumber: 1,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 1,
      events: [
        {
          type: "card_played",
          timestamp: "14:30:00",
          turn: 1,
          player: { id: 2, name: "Alice#1234", cardId: "" },
          card: { id: 10, name: "Northshire Cleric", cardId: "CS2_235" },
          manaCost: 1,
          target: null,
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("  Played Northshire Cleric (1 mana)")
  })

  it("renders card_played event with target", () => {
    const turn: Turn = {
      turnNumber: 2,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 2,
      events: [
        {
          type: "card_played",
          timestamp: "14:30:00",
          turn: 2,
          player: { id: 2, name: "Alice#1234", cardId: "" },
          card: { id: 10, name: "Frostbolt", cardId: "CS2_024" },
          manaCost: 2,
          target: { id: 66, name: "Garrosh Hellscream", cardId: "HERO_01" },
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("  Played Frostbolt (2 mana) -> Garrosh Hellscream")
  })

  it("renders attack event", () => {
    const turn: Turn = {
      turnNumber: 3,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 3,
      events: [
        {
          type: "attack",
          timestamp: "14:30:00",
          turn: 3,
          attacker: { id: 10, name: "Murloc Growfin", cardId: "NEW1_012" },
          defender: {
            id: 66,
            name: "Garrosh Hellscream",
            cardId: "HERO_01",
          },
          attackerDamage: 0,
          defenderDamage: 3,
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain(
      "  Murloc Growfin attacked Garrosh Hellscream -> 3 damage",
    )
  })

  it("renders hero_power_used event", () => {
    const turn: Turn = {
      turnNumber: 2,
      activePlayer: { id: 3, name: "Bob#5678", cardId: "" },
      mana: 1,
      events: [
        {
          type: "hero_power_used",
          timestamp: "14:30:00",
          turn: 2,
          player: { id: 3, name: "Bob#5678", cardId: "" },
          heroPower: { id: 67, name: "Armor Up!", cardId: "HERO_01bp" },
          target: { id: 3, name: "Bob#5678", cardId: "" },
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("  Used Armor Up! -> Bob#5678")
  })

  it("renders hero_power_used without target", () => {
    const turn: Turn = {
      turnNumber: 1,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 2,
      events: [
        {
          type: "hero_power_used",
          timestamp: "14:30:00",
          turn: 1,
          player: { id: 2, name: "Alice#1234", cardId: "" },
          heroPower: { id: 65, name: "Fireblast", cardId: "HERO_08bp" },
          target: null,
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("  Used Fireblast")
    expect(text).not.toContain("  Used Fireblast ->")
  })

  it("renders entity_died event", () => {
    const turn: Turn = {
      turnNumber: 3,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 3,
      events: [
        {
          type: "entity_died",
          timestamp: "14:30:00",
          turn: 3,
          entity: { id: 10, name: "Northshire Cleric", cardId: "CS2_235" },
          killedBy: { id: 20, name: "Fiery War Axe", cardId: "OG_033" },
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("  Northshire Cleric died (killed by Fiery War Axe)")
  })

  it("renders entity_died without killer", () => {
    const turn: Turn = {
      turnNumber: 3,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 3,
      events: [
        {
          type: "entity_died",
          timestamp: "14:30:00",
          turn: 3,
          entity: { id: 10, name: "Northshire Cleric", cardId: "CS2_235" },
          killedBy: null,
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("  Northshire Cleric died")
    expect(text).not.toContain("killed by")
  })

  it("renders mulligan event", () => {
    const turn: Turn = {
      turnNumber: 0,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 0,
      events: [
        {
          type: "mulligan",
          timestamp: "14:30:00",
          turn: 0,
          player: { id: 2, name: "Alice#1234", cardId: "" },
          offered: [
            { id: 10, name: "A", cardId: "" },
            { id: 11, name: "B", cardId: "" },
            { id: 12, name: "C", cardId: "" },
          ],
          kept: [
            { id: 10, name: "A", cardId: "" },
            { id: 12, name: "C", cardId: "" },
          ],
        },
      ],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("  Mulligan: kept 2 cards")
  })

  it("skips game_start and turn_start events in turn body", () => {
    const events: GameEvent[] = [
      {
        type: "turn_start",
        timestamp: "14:30:00",
        turn: 1,
        turnNumber: 1,
        activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
        mana: 1,
      },
    ]
    const turn: Turn = {
      turnNumber: 1,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 1,
      events,
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    const turnSection = text.split("--- Turn 1")[1]
    // Only the header line, no event lines indented
    expect(turnSection).not.toContain("  Turn")
  })

  it("renders empty turn with just header", () => {
    const turn: Turn = {
      turnNumber: 5,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 5,
      events: [],
    }
    const game = makeGame({ turns: [turn] })
    const text = formatGameText(game)
    expect(text).toContain("--- Turn 5 (Alice#1234) [5 mana] ---")
  })
})
