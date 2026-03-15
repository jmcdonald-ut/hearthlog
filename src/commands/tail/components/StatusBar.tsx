import { Box, Text } from "ink"
import React from "react"

import { formatFormatType, formatGameType } from "@/formatter/text"
import type { LiveGameState } from "@/tail/types"

export function StatusBar({
  gameState,
  sessionName,
}: {
  gameState: LiveGameState
  sessionName: string | null
}) {
  let statusText: string
  if (gameState.status === "waiting") {
    statusText = "Waiting for game..."
  } else if (gameState.status === "game_over") {
    statusText = "Game over"
  } else {
    const gt = formatGameType(gameState.gameType)
    const ft = formatFormatType(gameState.formatType)
    statusText = `Game in progress (${gt} ${ft})`
  }

  const session = sessionName ? `Session: ${sessionName}` : ""

  return (
    <Box borderStyle="single" paddingX={1} justifyContent="space-between">
      <Text>{statusText}</Text>
      <Text dimColor>{session}</Text>
      <Text dimColor>q: quit</Text>
    </Box>
  )
}
