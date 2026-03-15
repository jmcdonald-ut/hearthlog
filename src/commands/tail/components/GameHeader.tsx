import { Box, Text } from "ink"
import React from "react"

import type { LiveGameState } from "@/tail/types"

function formatPlayerLine(
  player: LiveGameState["players"] extends infer P
    ? P extends [infer A, ...unknown[]]
      ? A
      : never
    : never,
  isActive: boolean,
): string {
  const marker = isActive ? ">" : " "
  const armor = player.heroArmor > 0 ? ` +${player.heroArmor} armor` : ""
  const weapon = player.weaponEquipped
    ? ` | ${player.weaponEquipped.name || player.weaponEquipped.cardId || "Weapon"}`
    : ""
  return `${marker} ${player.name} | ${player.heroHealth}hp${armor} | ${player.mana}/${player.maxMana} mana | ${player.cardsInHand} cards | ${player.minionsOnBoard} minions${weapon}`
}

export function GameHeader({ gameState }: { gameState: LiveGameState }) {
  if (gameState.status === "waiting" || !gameState.players) {
    return null
  }

  const [p1, p2] = gameState.players
  return (
    <Box flexDirection="column" borderStyle="single" paddingX={1}>
      <Text>{formatPlayerLine(p1, gameState.activePlayerId === 1)}</Text>
      <Text>{formatPlayerLine(p2, gameState.activePlayerId === 2)}</Text>
      <Text dimColor>Turn {gameState.currentTurn}</Text>
    </Box>
  )
}
