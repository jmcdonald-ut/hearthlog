import {
  getAvailableActions,
  getGameSummary,
  getPlayedActions,
  getTurnOutcome,
  getTurnState,
} from "./game-data"
import { describe, expect, it } from "bun:test"

import type { Game } from "@/types"

function makeGame(overrides?: Partial<Game>): Game {
  return {
    players: [
      {
        playerId: 1,
        entityId: 2,
        name: "Alice#1234",
        heroEntity: { id: 68, name: "Jaina Proudmoore", cardId: "HERO_08" },
        heroPowerEntity: { id: 69, name: "Fireblast", cardId: "CS2_034" },
        goesFirst: true,
      },
      {
        playerId: 2,
        entityId: 3,
        name: "Bob#5678",
        heroEntity: { id: 70, name: "Garrosh Hellscream", cardId: "HERO_01" },
        heroPowerEntity: { id: 71, name: "Armor Up!", cardId: "CS2_102" },
        goesFirst: false,
      },
    ],
    localPlayer: {
      playerId: 1,
      entityId: 2,
      name: "Alice#1234",
      heroEntity: { id: 68, name: "Jaina Proudmoore", cardId: "HERO_08" },
      heroPowerEntity: { id: 69, name: "Fireblast", cardId: "CS2_034" },
      goesFirst: true,
    },
    gameType: "GT_RANKED",
    formatType: "FT_STANDARD",
    turns: [
      {
        turnNumber: 1,
        activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
        mana: 1,
        events: [
          {
            type: "turn_start",
            timestamp: "14:28:12",
            turn: 1,
            turnNumber: 1,
            activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
            mana: 1,
          },
          {
            type: "card_played",
            timestamp: "14:28:15",
            turn: 1,
            player: { id: 2, name: "Alice#1234", cardId: "" },
            card: { id: 42, name: "Argent Squire", cardId: "EX1_008" },
            manaCost: 1,
            target: null,
          },
        ],
        boardState: {
          entities: {
            68: {
              id: 68,
              name: "Jaina Proudmoore",
              cardId: "HERO_08",
              zone: "PLAY",
              controller: 1,
              cardType: "HERO",
              attack: 0,
              health: 30,
              damage: 0,
              cost: 0,
              exhausted: false,
              zonePosition: 0,
            },
            70: {
              id: 70,
              name: "Garrosh Hellscream",
              cardId: "HERO_01",
              zone: "PLAY",
              controller: 2,
              cardType: "HERO",
              attack: 0,
              health: 30,
              damage: 0,
              cost: 0,
              exhausted: false,
              zonePosition: 0,
            },
            42: {
              id: 42,
              name: "Argent Squire",
              cardId: "EX1_008",
              zone: "HAND",
              controller: 1,
              cardType: "MINION",
              attack: 1,
              health: 1,
              damage: 0,
              cost: 1,
              exhausted: false,
              zonePosition: 1,
            },
          },
        },
      },
    ],
    events: [],
    result: {
      winner: "Alice#1234",
      loser: "Bob#5678",
      conceded: false,
    },
    entities: {},
    ...overrides,
  }
}

describe("getGameSummary", () => {
  it("returns game summary with player turn numbers", () => {
    const game = makeGame()
    const summary = getGameSummary(game)
    expect(summary.player1.name).toBe("Alice#1234")
    expect(summary.player2.name).toBe("Bob#5678")
    expect(summary.localPlayer).toBe("Alice#1234")
    expect(summary.gameType).toBe("GT_RANKED")
    expect(summary.totalTurns).toBe(1)
    expect(summary.playerTurnNumbers).toEqual([1])
    expect(summary.result?.winner).toBe("Alice#1234")
  })
})

describe("getTurnState", () => {
  it("returns turn state with board snapshot", () => {
    const game = makeGame()
    const state = getTurnState(game, 1)
    expect(state).not.toBeNull()
    expect(state!.mana).toBe(1)
    expect(state!.player.heroHealth).toBe(30)
    expect(state!.opponent.heroHealth).toBe(30)
    expect(state!.player.handCards).toHaveLength(1)
    expect(state!.player.handCards[0].name).toBe("Argent Squire")
  })

  it("returns null for nonexistent turn", () => {
    const game = makeGame()
    expect(getTurnState(game, 99)).toBeNull()
  })

  it("returns fallback state when no board snapshot", () => {
    const game = makeGame({
      turns: [
        {
          turnNumber: 1,
          activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
          mana: 1,
          events: [
            {
              type: "turn_start",
              timestamp: "14:28:12",
              turn: 1,
              turnNumber: 1,
              activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
              mana: 1,
            },
          ],
          // no boardState
        },
      ],
    })
    const state = getTurnState(game, 1)
    expect(state).not.toBeNull()
    expect(state!.player.heroHealth).toBe(30)
    expect(state!.player.minionsInPlay).toHaveLength(0)
    expect(state!.player.handCards).toHaveLength(0)
    expect(state!.opponent.heroHealth).toBe(30)
  })

  it("returns minions, weapons, and full board state", () => {
    const game = makeGame({
      turns: [
        {
          turnNumber: 5,
          activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
          mana: 5,
          events: [],
          boardState: {
            entities: {
              68: {
                id: 68,
                name: "Jaina Proudmoore",
                cardId: "HERO_08",
                zone: "PLAY",
                controller: 1,
                cardType: "HERO",
                attack: 0,
                health: 30,
                damage: 5,
                cost: 0,
                exhausted: false,
                zonePosition: 0,
              },
              70: {
                id: 70,
                name: "Garrosh Hellscream",
                cardId: "HERO_01",
                zone: "PLAY",
                controller: 2,
                cardType: "HERO",
                attack: 0,
                health: 30,
                damage: 3,
                cost: 0,
                exhausted: false,
                zonePosition: 0,
              },
              50: {
                id: 50,
                name: "Boulderfist Ogre",
                cardId: "CS2_200",
                zone: "PLAY",
                controller: 1,
                cardType: "MINION",
                attack: 6,
                health: 7,
                damage: 0,
                cost: 6,
                exhausted: false,
                zonePosition: 1,
              },
              51: {
                id: 51,
                name: "Fiery War Axe",
                cardId: "CS2_106",
                zone: "PLAY",
                controller: 1,
                cardType: "WEAPON",
                attack: 3,
                health: 2,
                damage: 0,
                cost: 3,
                exhausted: false,
                zonePosition: 0,
              },
              52: {
                id: 52,
                name: "Arcanite Reaper",
                cardId: "CS2_112",
                zone: "PLAY",
                controller: 2,
                cardType: "WEAPON",
                attack: 5,
                health: 2,
                damage: 1,
                cost: 5,
                exhausted: false,
                zonePosition: 0,
              },
            },
          },
        },
      ],
    })
    const state = getTurnState(game, 5)
    expect(state).not.toBeNull()
    expect(state!.player.heroHealth).toBe(25)
    expect(state!.player.minionsInPlay).toHaveLength(1)
    expect(state!.player.minionsInPlay[0].name).toBe("Boulderfist Ogre")
    expect(state!.player.weapon).not.toBeNull()
    expect(state!.player.weapon!.name).toBe("Fiery War Axe")
    expect(state!.player.weapon!.durability).toBe(2)
    expect(state!.opponent.heroHealth).toBe(27)
    expect(state!.opponent.weapon).not.toBeNull()
    expect(state!.opponent.weapon!.name).toBe("Arcanite Reaper")
    expect(state!.opponent.weapon!.durability).toBe(1)
  })
})

describe("getAvailableActions", () => {
  it("returns available actions from turnOptions", () => {
    const game = makeGame({
      turnOptions: {
        1: {
          id: 1,
          options: [
            {
              index: 0,
              type: "END_TURN",
              mainEntity: null,
              error: "NONE",
              targets: [],
            },
            {
              index: 1,
              type: "POWER",
              mainEntity: {
                id: 42,
                name: "Argent Squire",
                cardId: "EX1_008",
              },
              error: "NONE",
              targets: [],
            },
          ],
        },
      },
    })

    const actions = getAvailableActions(game, 1)
    expect(actions).toHaveLength(2)
    expect(actions[0].type).toBe("END_TURN")
    expect(actions[1].entity).toBe("Argent Squire")
  })

  it("returns empty for turn without options", () => {
    const game = makeGame()
    expect(getAvailableActions(game, 1)).toHaveLength(0)
  })

  it("maps targets correctly", () => {
    const game = makeGame({
      turnOptions: {
        1: {
          id: 1,
          options: [
            {
              index: 0,
              type: "POWER",
              mainEntity: {
                id: 42,
                name: "Fireball",
                cardId: "CS2_029",
              },
              error: "NONE",
              targets: [
                {
                  entity: {
                    id: 70,
                    name: "Garrosh Hellscream",
                    cardId: "HERO_01",
                  },
                  error: "NONE",
                },
                {
                  entity: {
                    id: 55,
                    name: "Boulderfist Ogre",
                    cardId: "CS2_200",
                  },
                  error: "NONE",
                },
              ],
            },
          ],
        },
      },
    })

    const actions = getAvailableActions(game, 1)
    expect(actions).toHaveLength(1)
    expect(actions[0].targets).toHaveLength(2)
    expect(actions[0].targets[0].entity).toBe("Garrosh Hellscream")
    expect(actions[0].targets[0].cardId).toBe("HERO_01")
    expect(actions[0].targets[1].entity).toBe("Boulderfist Ogre")
  })
})

describe("getPlayedActions", () => {
  it("returns played actions from turn events", () => {
    const game = makeGame()
    const actions = getPlayedActions(game, 1)
    expect(actions).toHaveLength(1)
    expect(actions[0].type).toBe("card_played")
    expect(actions[0].description).toContain("Argent Squire")
    expect(actions[0].manaCost).toBe(1)
  })

  it("returns attack and hero power actions", () => {
    const game = makeGame({
      turns: [
        {
          turnNumber: 3,
          activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
          mana: 3,
          events: [
            {
              type: "turn_start",
              timestamp: "14:30:00",
              turn: 3,
              turnNumber: 3,
              activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
              mana: 3,
            },
            {
              type: "hero_power_used",
              timestamp: "14:30:02",
              turn: 3,
              player: { id: 2, name: "Alice#1234", cardId: "" },
              heroPower: { id: 69, name: "Fireblast", cardId: "CS2_034" },
              target: {
                id: 55,
                name: "Leper Gnome",
                cardId: "EX1_029",
              },
            },
            {
              type: "attack",
              timestamp: "14:30:05",
              turn: 3,
              attacker: {
                id: 42,
                name: "Argent Squire",
                cardId: "EX1_008",
              },
              defender: {
                id: 70,
                name: "Garrosh Hellscream",
                cardId: "HERO_01",
              },
              attackerDamage: 0,
              defenderDamage: 1,
            },
          ],
        },
      ],
    })

    const actions = getPlayedActions(game, 3)
    expect(actions).toHaveLength(2)
    expect(actions[0].type).toBe("hero_power_used")
    expect(actions[0].description).toContain("hero power")
    expect(actions[0].description).toContain("Leper Gnome")
    expect(actions[0].manaCost).toBe(2)
    expect(actions[1].type).toBe("attack")
    expect(actions[1].description).toContain("Argent Squire")
    expect(actions[1].description).toContain("Garrosh Hellscream")
  })
})

describe("getTurnOutcome", () => {
  it("returns outcome with deaths and draws", () => {
    const game = makeGame({
      turns: [
        {
          turnNumber: 3,
          activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
          mana: 3,
          events: [
            {
              type: "turn_start",
              timestamp: "14:30:00",
              turn: 3,
              turnNumber: 3,
              activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
              mana: 3,
            },
            {
              type: "attack",
              timestamp: "14:30:05",
              turn: 3,
              attacker: { id: 42, name: "Argent Squire", cardId: "EX1_008" },
              defender: {
                id: 55,
                name: "Leper Gnome",
                cardId: "EX1_029",
              },
              attackerDamage: 1,
              defenderDamage: 1,
            },
            {
              type: "entity_died",
              timestamp: "14:30:05",
              turn: 3,
              entity: { id: 55, name: "Leper Gnome", cardId: "EX1_029" },
              killedBy: { id: 42, name: "Argent Squire", cardId: "EX1_008" },
            },
          ],
        },
      ],
    })

    const outcome = getTurnOutcome(game, 3)
    expect(outcome).not.toBeNull()
    expect(outcome!.deaths).toHaveLength(1)
    expect(outcome!.deaths[0].name).toBe("Leper Gnome")
    expect(outcome!.damageDealt).toHaveLength(2)
  })

  it("returns null for nonexistent turn", () => {
    const game = makeGame()
    expect(getTurnOutcome(game, 99)).toBeNull()
  })

  it("includes cards drawn", () => {
    const game = makeGame({
      turns: [
        {
          turnNumber: 2,
          activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
          mana: 2,
          events: [
            {
              type: "turn_start",
              timestamp: "14:29:00",
              turn: 2,
              turnNumber: 2,
              activePlayer: { id: 2, name: "Alice#1234", cardId: "" },
              mana: 2,
            },
            {
              type: "card_drawn",
              timestamp: "14:29:01",
              turn: 2,
              player: { id: 2, name: "Alice#1234", cardId: "" },
              card: { id: 45, name: "Fireball", cardId: "CS2_029" },
            },
          ],
        },
      ],
    })

    const outcome = getTurnOutcome(game, 2)
    expect(outcome).not.toBeNull()
    expect(outcome!.cardsDrawn).toHaveLength(1)
    expect(outcome!.cardsDrawn[0].name).toBe("Fireball")
  })
})
