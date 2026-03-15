import { Box, Text } from "ink"
import React from "react"

import { formatStreamingEvent } from "@/tail/simple-renderer"
import type { GameEvent } from "@/types"

const MAX_VISIBLE = 20

export function EventFeed({ events }: { events: GameEvent[] }) {
  const visible = events.slice(-MAX_VISIBLE)
  const lines: string[] = []

  for (const event of visible) {
    const formatted = formatStreamingEvent(event)
    if (formatted) lines.push(formatted)
  }

  if (lines.length === 0) {
    return (
      <Box paddingX={1}>
        <Text dimColor>No events yet</Text>
      </Box>
    )
  }

  return (
    <Box flexDirection="column" paddingX={1} flexGrow={1}>
      {lines.map((line, i) => (
        <Text key={i}>{line}</Text>
      ))}
    </Box>
  )
}
