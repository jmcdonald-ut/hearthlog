import type { GameAssessment } from "./types"

import type { Game } from "@/types"

export function formatAssessmentText(
  assessment: GameAssessment,
  game: Game,
): string {
  const lines: string[] = []

  const p1 = game.players[0]
  const p2 = game.players[1]
  const localName = game.localPlayer?.name ?? p1.name
  const opponentName = localName === p1.name ? p2.name : p1.name
  const localHero = (localName === p1.name ? p1.heroEntity : p2.heroEntity).name
  const opponentHero = (localName === p1.name ? p2.heroEntity : p1.heroEntity)
    .name
  const resultStr = game.result
    ? game.result.winner === localName
      ? "Won"
      : "Lost"
    : "Unknown"

  lines.push("=== GAME ASSESSMENT ===")
  lines.push(
    `${game.gameType} ${game.formatType} | You (${localHero || "Unknown"}) vs ${opponentName} (${opponentHero || "Unknown"})`,
  )
  lines.push(
    `Result: ${resultStr} | Overall: ${capitalize(assessment.overallGrade)}`,
  )
  lines.push("")
  lines.push(`Summary: ${assessment.summary}`)

  if (assessment.strengths.length > 0) {
    lines.push("")
    lines.push("Strengths:")
    for (const s of assessment.strengths) {
      lines.push(`  - ${s}`)
    }
  }

  if (assessment.areasForImprovement.length > 0) {
    lines.push("")
    lines.push("Areas for Improvement:")
    for (const a of assessment.areasForImprovement) {
      lines.push(`  - ${a}`)
    }
  }

  if (assessment.keyTurningPoints.length > 0) {
    lines.push("")
    lines.push("Key Turning Points:")
    for (const tp of assessment.keyTurningPoints) {
      lines.push(
        `  [${tp.impact.toUpperCase()}] Turn ${tp.turnNumber}: ${tp.description}`,
      )
    }
  }

  lines.push("")
  lines.push("--- Turn-by-Turn ---")

  for (const ta of assessment.turnAssessments) {
    lines.push("")
    const dots = ".".repeat(
      Math.max(
        2,
        40 - `Turn ${ta.turnNumber} [${ta.manaAvailable} mana] `.length,
      ),
    )
    lines.push(
      `Turn ${ta.turnNumber} [${ta.manaAvailable} mana] ${dots} ${ta.grade}`,
    )
    lines.push(`  ${ta.reasoning}`)
    if (ta.betterPlay) {
      lines.push(`  Better play: ${ta.betterPlay}`)
    }
    if (ta.missedLethal) {
      lines.push(`  ⚠ MISSED LETHAL`)
    }
  }

  return lines.join("\n")
}

export function formatAssessmentJson(assessment: GameAssessment): object {
  return assessment
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
