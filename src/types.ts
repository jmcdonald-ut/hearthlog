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

// --- Deep parser types (Phase 2) ---

export interface EntityRef {
  id: number
  name: string
  cardId: string
}

export type Zone =
  | "DECK"
  | "HAND"
  | "PLAY"
  | "GRAVEYARD"
  | "SETASIDE"
  | "REMOVEDFROMGAME"
  | "SECRET"
  | "UNKNOWN"

export type CardType =
  | "MINION"
  | "SPELL"
  | "WEAPON"
  | "HERO"
  | "HERO_POWER"
  | "ENCHANTMENT"
  | "GAME"
  | "PLAYER"
  | "UNKNOWN"

export interface PlayerInfo {
  playerId: number
  entityId: number
  name: string
  heroEntity: EntityRef
  heroPowerEntity: EntityRef
  goesFirst: boolean
}

export interface EntityState {
  id: number
  name: string
  cardId: string
  zone: Zone
  controller: number
  cardType: CardType
  attack: number
  health: number
  damage: number
  cost: number
  exhausted: boolean
  zonePosition: number
}

export interface GameStartEvent {
  type: "game_start"
  timestamp: string
  turn: number
  players: [PlayerInfo, PlayerInfo]
  gameType: string
  formatType: string
}

export interface MulliganEvent {
  type: "mulligan"
  timestamp: string
  turn: number
  player: EntityRef
  offered: EntityRef[]
  kept: EntityRef[]
}

export interface TurnStartEvent {
  type: "turn_start"
  timestamp: string
  turn: number
  turnNumber: number
  activePlayer: EntityRef
  mana: number
}

export interface CardPlayedEvent {
  type: "card_played"
  timestamp: string
  turn: number
  player: EntityRef
  card: EntityRef
  manaCost: number
  target: EntityRef | null
}

export interface AttackEvent {
  type: "attack"
  timestamp: string
  turn: number
  attacker: EntityRef
  defender: EntityRef
  attackerDamage: number
  defenderDamage: number
}

export interface HeroPowerUsedEvent {
  type: "hero_power_used"
  timestamp: string
  turn: number
  player: EntityRef
  heroPower: EntityRef
  target: EntityRef | null
}

export interface CardDrawnEvent {
  type: "card_drawn"
  timestamp: string
  turn: number
  player: EntityRef
  card: EntityRef
}

export interface EntityDiedEvent {
  type: "entity_died"
  timestamp: string
  turn: number
  entity: EntityRef
  killedBy: EntityRef | null
}

export interface GameEndEvent {
  type: "game_end"
  timestamp: string
  turn: number
  winner: EntityRef
  loser: EntityRef
  conceded: boolean
}

export type GameEvent =
  | GameStartEvent
  | MulliganEvent
  | TurnStartEvent
  | CardPlayedEvent
  | AttackEvent
  | HeroPowerUsedEvent
  | CardDrawnEvent
  | EntityDiedEvent
  | GameEndEvent

export interface BoardSnapshot {
  entities: Record<number, EntityState>
}

export interface OptionTarget {
  entity: EntityRef
  error: string
}

export interface GameOption {
  index: number
  type: "END_TURN" | "POWER"
  mainEntity: EntityRef | null
  error: string
  targets: OptionTarget[]
}

export interface TurnOptions {
  id: number
  options: GameOption[]
}

export interface Turn {
  turnNumber: number
  activePlayer: EntityRef
  mana: number
  events: GameEvent[]
  boardState?: BoardSnapshot
}

export interface Game {
  players: [PlayerInfo, PlayerInfo]
  localPlayer: PlayerInfo | null
  gameType: string
  formatType: string
  turns: Turn[]
  events: GameEvent[]
  result: GameResult | null
  entities: Record<number, EntityState>
  turnOptions?: Record<number, TurnOptions>
}
