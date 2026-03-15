import { formatStreamingEvent } from "./simple-renderer"
import { describe, expect, it } from "bun:test"

import type {
  CardPlayedEvent,
  GameEndEvent,
  GameStartEvent,
  TurnStartEvent,
} from "@/types"

describe("formatStreamingEvent", () => {
  it("formats game_start event", () => {
    const event: GameStartEvent = {
      type: "game_start",
      timestamp: "",
      turn: 0,
      players: [
        {
          playerId: 1,
          entityId: 2,
          name: "Alice#1234",
          heroEntity: { id: 68, name: "", cardId: "HERO_09ai" },
          heroPowerEntity: { id: 69, name: "", cardId: "CS1h_001" },
          goesFirst: true,
        },
        {
          playerId: 2,
          entityId: 3,
          name: "Bob#5678",
          heroEntity: { id: 70, name: "", cardId: "HERO_02a" },
          heroPowerEntity: { id: 71, name: "", cardId: "CS1h_002" },
          goesFirst: false,
        },
      ],
      gameType: "GT_RANKED",
      formatType: "FT_STANDARD",
    }

    const result = formatStreamingEvent(event)
    expect(result).toContain("Alice#1234")
    expect(result).toContain("Bob#5678")
    expect(result).toContain("Ranked")
    expect(result).toContain("Standard")
  })

  it("formats turn_start event", () => {
    const event: TurnStartEvent = {
      type: "turn_start",
      timestamp: "14:28:12",
      turn: 3,
      turnNumber: 3,
      activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
      mana: 3,
    }

    const result = formatStreamingEvent(event)
    expect(result).toContain("Turn 3")
    expect(result).toContain("Alice#1234")
    expect(result).toContain("3 mana")
  })

  it("formats game_end event", () => {
    const event: GameEndEvent = {
      type: "game_end",
      timestamp: "14:36:10",
      turn: 8,
      winner: { id: 2, name: "Alice#1234", cardId: "" },
      loser: { id: 3, name: "Bob#5678", cardId: "" },
      conceded: false,
    }

    const result = formatStreamingEvent(event)
    expect(result).toContain("Alice#1234 wins!")
  })

  it("formats game_end with concede", () => {
    const event: GameEndEvent = {
      type: "game_end",
      timestamp: "14:36:10",
      turn: 8,
      winner: { id: 2, name: "Alice#1234", cardId: "" },
      loser: { id: 3, name: "Bob#5678", cardId: "" },
      conceded: true,
    }

    const result = formatStreamingEvent(event)
    expect(result).toContain("conceded")
  })

  it("delegates card_played to formatEvent", () => {
    const event: CardPlayedEvent = {
      type: "card_played",
      timestamp: "14:29:07",
      turn: 1,
      player: { id: 2, name: "Alice#1234", cardId: "" },
      card: { id: 10, name: "Fireball", cardId: "CS2_029" },
      manaCost: 4,
      target: null,
    }

    const result = formatStreamingEvent(event)
    expect(result).toContain("Fireball")
    expect(result).toContain("4 mana")
  })
})
