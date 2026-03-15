import type { EntityRef } from "@/types"

export interface LivePlayerState {
  name: string
  heroHealth: number
  heroArmor: number
  mana: number
  maxMana: number
  cardsInHand: number
  minionsOnBoard: number
  weaponEquipped: EntityRef | null
}

export interface LiveGameState {
  status: "waiting" | "in_game" | "game_over"
  players: [LivePlayerState, LivePlayerState] | null
  currentTurn: number
  activePlayerId: number | null
  gameType: string
  formatType: string
}
