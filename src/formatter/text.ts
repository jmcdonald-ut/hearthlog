import type { EntityRef, Game, GameEvent, Turn } from "@/types"

export function formatEntityName(ref: EntityRef): string {
  return ref.name || ref.cardId || "Unknown"
}

export function formatGameType(gt: string): string {
  const map: Record<string, string> = {
    GT_RANKED: "Ranked",
    GT_CASUAL: "Casual",
    GT_ARENA: "Arena",
    GT_VS_AI: "vs AI",
    GT_TUTORIAL: "Tutorial",
    GT_TAVERNBRAWL: "Tavern Brawl",
    GT_BATTLEGROUNDS: "Battlegrounds",
    GT_VS_FRIEND: "vs Friend",
    GT_TWIST: "Twist",
  }
  return map[gt] ?? gt
}

export function formatFormatType(ft: string): string {
  const map: Record<string, string> = {
    FT_STANDARD: "Standard",
    FT_WILD: "Wild",
    FT_CLASSIC: "Classic",
    FT_TWIST: "Twist",
  }
  return map[ft] ?? ft
}

export function formatEvent(event: GameEvent): string | null {
  switch (event.type) {
    case "game_start":
    case "turn_start":
    case "game_end":
      return null
    case "mulligan":
      return `Mulligan: kept ${event.kept.length} cards`
    case "card_played": {
      let line = `Played ${formatEntityName(event.card)} (${event.manaCost} mana)`
      if (event.target) {
        line += ` -> ${formatEntityName(event.target)}`
      }
      return line
    }
    case "attack":
      return `${formatEntityName(event.attacker)} attacked ${formatEntityName(event.defender)} -> ${event.defenderDamage} damage`
    case "hero_power_used": {
      let line = `Used ${formatEntityName(event.heroPower)}`
      if (event.target) {
        line += ` -> ${formatEntityName(event.target)}`
      }
      return line
    }
    case "card_drawn":
      return event.card.name ? `Drew ${event.card.name}` : "Drew a card"
    case "entity_died": {
      let line = `${formatEntityName(event.entity)} died`
      if (event.killedBy) {
        line += ` (killed by ${formatEntityName(event.killedBy)})`
      }
      return line
    }
  }
}

export function formatTurn(turn: Turn): string {
  const player = formatEntityName(turn.activePlayer)
  const header = `--- Turn ${turn.turnNumber} (${player}) [${turn.mana} mana] ---`

  const eventLines: string[] = []
  for (const event of turn.events) {
    const line = formatEvent(event)
    if (line) {
      eventLines.push(`  ${line}`)
    }
  }

  if (eventLines.length === 0) return header
  return header + "\n" + eventLines.join("\n")
}

export function formatGameText(game: Game): string {
  const lines: string[] = []

  lines.push("=== HEARTHSTONE GAME ===")
  lines.push(
    `${formatGameType(game.gameType)} ${formatFormatType(game.formatType)}`,
  )

  const p1 = game.players[0]
  const p2 = game.players[1]
  lines.push("")
  lines.push(
    `  ${p1.name} (${formatEntityName(p1.heroEntity)}) vs ${p2.name} (${formatEntityName(p2.heroEntity)})`,
  )

  const firstPlayer = game.players.find((p) => p.goesFirst)
  if (firstPlayer) {
    lines.push(`  ${firstPlayer.name} goes first`)
  }

  for (const turn of game.turns) {
    lines.push("")
    lines.push(formatTurn(turn))
  }

  lines.push("")
  lines.push("=== GAME OVER ===")
  if (game.result) {
    const { winner, loser, conceded } = game.result
    if (conceded) {
      lines.push(`  ${winner} wins! (${loser} conceded)`)
    } else {
      lines.push(`  ${winner} wins!`)
    }
  }

  return lines.join("\n")
}
