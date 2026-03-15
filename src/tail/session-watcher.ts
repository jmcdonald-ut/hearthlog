import path from "node:path"

import { discoverSessions } from "@/sessions/discovery"
import type { SessionInfo } from "@/types"

export class SessionWatcher {
  private interval: ReturnType<typeof setInterval> | null = null
  private currentSession: string | null = null

  constructor(
    private logsDir: string,
    private onSessionChange: (
      powerLogPath: string,
      sessionName: string,
    ) => void,
    private discoverFn: (logsDir: string) => SessionInfo[] = discoverSessions,
    private pollInterval = 5000,
  ) {}

  start(): void {
    this.check()
    this.interval = setInterval(() => {
      this.check()
    }, this.pollInterval)
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval)
      this.interval = null
    }
  }

  private check(): void {
    try {
      const sessions = this.discoverFn(this.logsDir)
      if (sessions.length === 0) return

      const latest = sessions[0]
      if (latest.dirName !== this.currentSession && latest.hasPowerLog) {
        this.currentSession = latest.dirName
        const powerLogPath = path.join(latest.path, "Power.log")
        this.onSessionChange(powerLogPath, latest.dirName)
      }
    } catch {
      // logs dir might not exist yet
    }
  }
}
