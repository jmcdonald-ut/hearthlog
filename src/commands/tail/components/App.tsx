import { EventFeed } from "./EventFeed"
import { GameHeader } from "./GameHeader"
import { StatusBar } from "./StatusBar"
import { Box, useApp, useInput } from "ink"
import React, { useCallback, useEffect, useRef, useState } from "react"

import { StreamingParser } from "@/parser/streaming-parser"
import { LogFileWatcher } from "@/tail/file-watcher"
import { SessionWatcher } from "@/tail/session-watcher"
import type { LiveGameState } from "@/tail/types"
import type { GameEvent } from "@/types"

const BATCH_INTERVAL = 100

export default function App({ logsDir }: { logsDir: string }) {
  const { exit } = useApp()
  const [events, setEvents] = useState<GameEvent[]>([])
  const [gameState, setGameState] = useState<LiveGameState>({
    status: "waiting",
    players: null,
    currentTurn: 0,
    activePlayerId: null,
    gameType: "",
    formatType: "",
  })
  const [sessionName, setSessionName] = useState<string | null>(null)

  const parserRef = useRef<StreamingParser | null>(null)
  const batchRef = useRef<GameEvent[]>([])
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const flushEvents = useCallback(() => {
    if (batchRef.current.length === 0) return
    const batch = batchRef.current
    batchRef.current = []
    setEvents((prev) => [...prev, ...batch])
    if (parserRef.current) {
      setGameState(parserRef.current.getGameState())
    }
  }, [])

  useEffect(() => {
    const parser = new StreamingParser((event) => {
      batchRef.current.push(event)
      if (!timerRef.current) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null
          flushEvents()
        }, BATCH_INTERVAL)
      }
    })
    parserRef.current = parser

    let fileWatcher: LogFileWatcher | null = null

    const sessionWatcher = new SessionWatcher(logsDir, (powerLogPath, name) => {
      setSessionName(name)
      setEvents([])
      parser.reset()

      if (fileWatcher) {
        fileWatcher.switchFile(powerLogPath)
      } else {
        fileWatcher = new LogFileWatcher(
          powerLogPath,
          (lines) => {
            for (const line of lines) {
              parser.pushLine(line)
            }
          },
          () => {
            parser.reset()
            setEvents([])
            setGameState(parser.getGameState())
          },
        )
        fileWatcher.start()
      }
    })

    sessionWatcher.start()

    return () => {
      sessionWatcher.stop()
      fileWatcher?.stop()
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [logsDir, flushEvents])

  useInput((input) => {
    if (input === "q") {
      exit()
    }
  })

  return (
    <Box flexDirection="column">
      <StatusBar gameState={gameState} sessionName={sessionName} />
      <GameHeader gameState={gameState} />
      <EventFeed events={events} />
    </Box>
  )
}
