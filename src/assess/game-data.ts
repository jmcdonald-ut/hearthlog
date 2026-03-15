import type { EntityState, Game } from "@/types"

export interface GameSummary {
  player1: { name: string; hero: string; goesFirst: boolean }
  player2: { name: string; hero: string; goesFirst: boolean }
  localPlayer: string
  gameType: string
  formatType: string
  totalTurns: number
  playerTurnNumbers: number[]
  result: { winner: string; loser: string; conceded: boolean } | null
}

export interface MinionState {
  name: string
  cardId: string
  attack: number
  health: number
  damage: number
  exhausted: boolean
  position: number
}

export interface TurnState {
  turnNumber: number
  activePlayer: string
  mana: number
  player: {
    heroHealth: number
    heroArmor: number
    minionsInPlay: MinionState[]
    handSize: number
    handCards: { name: string; cardId: string; cost: number }[]
    weapon: { name: string; attack: number; durability: number } | null
  }
  opponent: {
    heroHealth: number
    heroArmor: number
    minionsInPlay: MinionState[]
    handSize: number
    weapon: { name: string; attack: number; durability: number } | null
  }
}

export interface AvailableAction {
  type: "END_TURN" | "POWER"
  entity: string
  cardId: string
  error: string
  targets: { entity: string; cardId: string; error: string }[]
}

export interface PlayedAction {
  type: "card_played" | "attack" | "hero_power_used"
  description: string
  manaCost?: number
}

export interface TurnOutcome {
  deaths: { name: string; killedBy: string | null }[]
  damageDealt: { target: string; amount: number }[]
  cardsDrawn: { name: string }[]
}

export function getGameSummary(game: Game): GameSummary {
  const p1 = game.players[0]
  const p2 = game.players[1]
  const localName = game.localPlayer?.name ?? p1.name
  const localEntityId = game.localPlayer?.entityId

  const playerTurnNumbers = game.turns
    .filter(
      (t) =>
        t.activePlayer.id === localEntityId ||
        t.activePlayer.name === localName,
    )
    .map((t) => t.turnNumber)

  return {
    player1: {
      name: p1.name,
      hero: p1.heroEntity.name || p1.heroEntity.cardId,
      goesFirst: p1.goesFirst,
    },
    player2: {
      name: p2.name,
      hero: p2.heroEntity.name || p2.heroEntity.cardId,
      goesFirst: p2.goesFirst,
    },
    localPlayer: localName,
    gameType: game.gameType,
    formatType: game.formatType,
    totalTurns: game.turns.length,
    playerTurnNumbers,
    result: game.result,
  }
}

export function getTurnState(game: Game, turnNumber: number): TurnState | null {
  const turn = game.turns.find((t) => t.turnNumber === turnNumber)
  if (!turn) return null

  const localPlayerId = game.localPlayer?.playerId ?? 1
  const snapshot = turn.boardState?.entities
  if (!snapshot) {
    return {
      turnNumber,
      activePlayer: turn.activePlayer.name,
      mana: turn.mana,
      player: {
        heroHealth: 30,
        heroArmor: 0,
        minionsInPlay: [],
        handSize: 0,
        handCards: [],
        weapon: null,
      },
      opponent: {
        heroHealth: 30,
        heroArmor: 0,
        minionsInPlay: [],
        handSize: 0,
        weapon: null,
      },
    }
  }

  const entities = Object.values(snapshot)
  const opponentPlayerId = localPlayerId === 1 ? 2 : 1

  return {
    turnNumber,
    activePlayer: turn.activePlayer.name,
    mana: turn.mana,
    player: buildPlayerState(entities, localPlayerId),
    opponent: buildOpponentState(entities, opponentPlayerId),
  }
}

function buildPlayerState(
  entities: EntityState[],
  playerId: number,
): TurnState["player"] {
  const hero = entities.find(
    (e) =>
      e.cardType === "HERO" && e.controller === playerId && e.zone === "PLAY",
  )
  const weapon = entities.find(
    (e) =>
      e.cardType === "WEAPON" && e.controller === playerId && e.zone === "PLAY",
  )
  const minions = entities
    .filter(
      (e) =>
        e.cardType === "MINION" &&
        e.controller === playerId &&
        e.zone === "PLAY",
    )
    .sort((a, b) => a.zonePosition - b.zonePosition)
    .map(entityToMinion)

  const hand = entities.filter(
    (e) => e.controller === playerId && e.zone === "HAND",
  )

  return {
    heroHealth: hero ? hero.health - hero.damage : 30,
    heroArmor: hero
      ? parseInt(String((hero as EntityState & { armor?: number }).armor ?? 0))
      : 0,
    minionsInPlay: minions,
    handSize: hand.length,
    handCards: hand.map((e) => ({
      name: e.name || e.cardId,
      cardId: e.cardId,
      cost: e.cost,
    })),
    weapon: weapon
      ? {
          name: weapon.name || weapon.cardId,
          attack: weapon.attack,
          durability: weapon.health - weapon.damage,
        }
      : null,
  }
}

function buildOpponentState(
  entities: EntityState[],
  playerId: number,
): TurnState["opponent"] {
  const hero = entities.find(
    (e) =>
      e.cardType === "HERO" && e.controller === playerId && e.zone === "PLAY",
  )
  const weapon = entities.find(
    (e) =>
      e.cardType === "WEAPON" && e.controller === playerId && e.zone === "PLAY",
  )
  const minions = entities
    .filter(
      (e) =>
        e.cardType === "MINION" &&
        e.controller === playerId &&
        e.zone === "PLAY",
    )
    .sort((a, b) => a.zonePosition - b.zonePosition)
    .map(entityToMinion)

  const hand = entities.filter(
    (e) => e.controller === playerId && e.zone === "HAND",
  )

  return {
    heroHealth: hero ? hero.health - hero.damage : 30,
    heroArmor: 0,
    minionsInPlay: minions,
    handSize: hand.length,
    weapon: weapon
      ? {
          name: weapon.name || weapon.cardId,
          attack: weapon.attack,
          durability: weapon.health - weapon.damage,
        }
      : null,
  }
}

function entityToMinion(e: EntityState): MinionState {
  return {
    name: e.name || e.cardId,
    cardId: e.cardId,
    attack: e.attack,
    health: e.health,
    damage: e.damage,
    exhausted: e.exhausted,
    position: e.zonePosition,
  }
}

export function getAvailableActions(
  game: Game,
  turnNumber: number,
): AvailableAction[] {
  const turnOpts = game.turnOptions?.[turnNumber]
  if (!turnOpts) return []

  return turnOpts.options.map((opt) => ({
    type: opt.type,
    entity: opt.mainEntity?.name || opt.mainEntity?.cardId || "",
    cardId: opt.mainEntity?.cardId || "",
    error: opt.error,
    targets: opt.targets.map((t) => ({
      entity: t.entity.name || t.entity.cardId || "",
      cardId: t.entity.cardId || "",
      error: t.error,
    })),
  }))
}

export function getPlayedActions(
  game: Game,
  turnNumber: number,
): PlayedAction[] {
  const turn = game.turns.find((t) => t.turnNumber === turnNumber)
  if (!turn) return []

  return turn.events
    .filter(
      (e) =>
        e.type === "card_played" ||
        e.type === "attack" ||
        e.type === "hero_power_used",
    )
    .map((e) => {
      switch (e.type) {
        case "card_played":
          return {
            type: "card_played" as const,
            description: `Played ${e.card.name || e.card.cardId}${e.target ? ` targeting ${e.target.name || e.target.cardId}` : ""}`,
            manaCost: e.manaCost,
          }
        case "attack":
          return {
            type: "attack" as const,
            description: `${e.attacker.name || e.attacker.cardId} attacked ${e.defender.name || e.defender.cardId} (${e.defenderDamage} damage dealt, ${e.attackerDamage} damage taken)`,
          }
        case "hero_power_used":
          return {
            type: "hero_power_used" as const,
            description: `Used hero power${e.target ? ` on ${e.target.name || e.target.cardId}` : ""}`,
            manaCost: 2,
          }
      }
    })
}

export function getTurnOutcome(
  game: Game,
  turnNumber: number,
): TurnOutcome | null {
  const turn = game.turns.find((t) => t.turnNumber === turnNumber)
  if (!turn) return null

  const deaths = turn.events
    .filter((e) => e.type === "entity_died")
    .map((e) => {
      if (e.type !== "entity_died") throw new Error("unreachable")
      return {
        name: e.entity.name || e.entity.cardId,
        killedBy: e.killedBy ? e.killedBy.name || e.killedBy.cardId : null,
      }
    })

  const damageDealt = turn.events
    .filter((e) => e.type === "attack")
    .flatMap((e) => {
      if (e.type !== "attack") return []
      const results = []
      if (e.defenderDamage > 0) {
        results.push({
          target: e.defender.name || e.defender.cardId,
          amount: e.defenderDamage,
        })
      }
      if (e.attackerDamage > 0) {
        results.push({
          target: e.attacker.name || e.attacker.cardId,
          amount: e.attackerDamage,
        })
      }
      return results
    })

  const cardsDrawn = turn.events
    .filter((e) => e.type === "card_drawn")
    .map((e) => {
      if (e.type !== "card_drawn") throw new Error("unreachable")
      return { name: e.card.name || e.card.cardId }
    })

  return { deaths, damageDealt, cardsDrawn }
}
