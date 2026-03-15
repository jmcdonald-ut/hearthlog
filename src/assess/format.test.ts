import { formatAssessmentJson, formatAssessmentText } from "./format"
import type { GameAssessment } from "./types"
import { describe, expect, it } from "bun:test"

import type { Game } from "@/types"

const assessment: GameAssessment = {
  overallGrade: "good",
  summary: "Solid gameplay with efficient mana usage throughout the game.",
  turnAssessments: [
    {
      turnNumber: 1,
      grade: "optimal",
      reasoning: "Coined out 2-drop on curve",
      missedLethal: false,
      manaUsed: 1,
      manaAvailable: 1,
    },
    {
      turnNumber: 3,
      grade: "suboptimal",
      reasoning: "Used hero power instead of playing 2-drop from hand",
      betterPlay:
        "Play Bloodfen Raptor (2 mana) + hero power (2 mana) for better board development",
      missedLethal: false,
      manaUsed: 2,
      manaAvailable: 3,
    },
  ],
  keyTurningPoints: [
    {
      turnNumber: 3,
      description: "Missed opportunity to develop board",
      impact: "medium",
    },
  ],
  strengths: ["Good tempo plays on turns 1-2"],
  areasForImprovement: ["Mana efficiency in mid-game"],
}

const game: Game = {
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
      heroEntity: { id: 70, name: "Garrosh Hellscream", cardId: "HERO_01" },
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
  turns: [],
  events: [],
  result: { winner: "Alice#1234", loser: "Bob#5678", conceded: false },
  entities: {},
}

describe("formatAssessmentText", () => {
  it("includes header with game info", () => {
    const text = formatAssessmentText(assessment, game)
    expect(text).toContain("=== GAME ASSESSMENT ===")
    expect(text).toContain("Jaina Proudmoore")
    expect(text).toContain("Result: Won")
    expect(text).toContain("Overall: Good")
  })

  it("includes summary and strengths", () => {
    const text = formatAssessmentText(assessment, game)
    expect(text).toContain("Solid gameplay")
    expect(text).toContain("Good tempo plays")
  })

  it("includes turn-by-turn assessments", () => {
    const text = formatAssessmentText(assessment, game)
    expect(text).toContain("Turn 1")
    expect(text).toContain("optimal")
    expect(text).toContain("Turn 3")
    expect(text).toContain("suboptimal")
    expect(text).toContain("Better play:")
  })

  it("includes key turning points", () => {
    const text = formatAssessmentText(assessment, game)
    expect(text).toContain("[MEDIUM] Turn 3")
  })

  it("includes areas for improvement", () => {
    const text = formatAssessmentText(assessment, game)
    expect(text).toContain("Mana efficiency")
  })
})

describe("formatAssessmentJson", () => {
  it("returns assessment as-is", () => {
    const json = formatAssessmentJson(assessment)
    expect(json).toEqual(assessment)
  })
})
