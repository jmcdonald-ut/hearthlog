export type OutputFormat = "text" | "json"

export interface SessionInfo {
  dirName: string
  path: string
  timestamp: Date
  hasPowerLog: boolean
  gameCount: number
  games: GameInfo[]
}

export interface GameInfo {
  gameNumber: number
  startTime: string
  endTime: string | null
  player1: string
  player2: string
  gameType: string
  formatType: string
  result: GameResult | null
}

export interface GameResult {
  winner: string
  loser: string
  conceded: boolean
}
