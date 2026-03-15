import type { ParsedEntityRef } from "./types"

import type { CardType, EntityRef, EntityState, Zone } from "@/types"

interface MutableEntity {
  id: number
  name: string
  cardId: string
  tags: Map<string, string>
}

const ZONE_MAP: Record<string, Zone> = {
  DECK: "DECK",
  HAND: "HAND",
  PLAY: "PLAY",
  GRAVEYARD: "GRAVEYARD",
  SETASIDE: "SETASIDE",
  REMOVEDFROMGAME: "REMOVEDFROMGAME",
  SECRET: "SECRET",
}

const CARD_TYPE_MAP: Record<string, CardType> = {
  MINION: "MINION",
  SPELL: "SPELL",
  WEAPON: "WEAPON",
  HERO: "HERO",
  HERO_POWER: "HERO_POWER",
  ENCHANTMENT: "ENCHANTMENT",
  GAME: "GAME",
  PLAYER: "PLAYER",
}

export class EntityTracker {
  private entities = new Map<number, MutableEntity>()
  private nameIndex = new Map<string, number>()

  createEntity(
    id: number,
    cardId: string,
    name: string,
    initialTags: Record<string, string>,
  ): void {
    const tags = new Map(Object.entries(initialTags))
    const entity: MutableEntity = { id, name, cardId, tags }
    this.entities.set(id, entity)
    if (name) {
      this.nameIndex.set(name, id)
    }
  }

  updateTag(entityId: number, tag: string, value: string): void {
    const entity = this.entities.get(entityId)
    if (entity) {
      entity.tags.set(tag, value)
    }
  }

  revealEntity(
    entityId: number,
    cardId: string,
    tags: Record<string, string>,
  ): void {
    const entity = this.entities.get(entityId)
    if (!entity) return
    if (cardId) entity.cardId = cardId
    for (const [tag, value] of Object.entries(tags)) {
      entity.tags.set(tag, value)
    }
  }

  setEntityName(entityId: number, name: string): void {
    const entity = this.entities.get(entityId)
    if (entity) {
      entity.name = name
      this.nameIndex.set(name, entityId)
    }
  }

  resolveRef(ref: ParsedEntityRef): number | null {
    switch (ref.kind) {
      case "id":
        return this.entities.has(ref.id) ? ref.id : null
      case "complex":
        return this.entities.has(ref.id) ? ref.id : null
      case "name":
        return this.nameIndex.get(ref.name) ?? null
    }
  }

  getTag(entityId: number, tag: string): string | undefined {
    return this.entities.get(entityId)?.tags.get(tag)
  }

  getName(entityId: number): string {
    return this.entities.get(entityId)?.name ?? ""
  }

  snapshot(id: number): EntityState {
    const entity = this.entities.get(id)
    if (!entity) {
      return {
        id,
        name: "",
        cardId: "",
        zone: "UNKNOWN",
        controller: 0,
        cardType: "UNKNOWN",
        attack: 0,
        health: 0,
        damage: 0,
        cost: 0,
        exhausted: false,
        zonePosition: 0,
      }
    }

    const tag = (key: string) => entity.tags.get(key)
    const numTag = (key: string) => parseInt(tag(key) ?? "0", 10) || 0

    return {
      id: entity.id,
      name: entity.name,
      cardId: entity.cardId,
      zone: ZONE_MAP[tag("ZONE") ?? ""] ?? "UNKNOWN",
      controller: numTag("CONTROLLER"),
      cardType: CARD_TYPE_MAP[tag("CARDTYPE") ?? ""] ?? "UNKNOWN",
      attack: numTag("ATK"),
      health: numTag("HEALTH"),
      damage: numTag("DAMAGE"),
      cost: numTag("COST"),
      exhausted: tag("EXHAUSTED") === "1",
      zonePosition: numTag("ZONE_POSITION"),
    }
  }

  snapshotRef(id: number): EntityRef {
    const entity = this.entities.get(id)
    return {
      id,
      name: entity?.name ?? "",
      cardId: entity?.cardId ?? "",
    }
  }

  snapshotAll(): Record<number, EntityState> {
    const result: Record<number, EntityState> = {}
    for (const id of this.entities.keys()) {
      result[id] = this.snapshot(id)
    }
    return result
  }

  findByTag(tag: string, value: string): number | null {
    for (const [id, entity] of this.entities) {
      if (entity.tags.get(tag) === value) return id
    }
    return null
  }

  getPlayerEntityId(playerId: number): number | null {
    for (const [id, entity] of this.entities) {
      if (
        entity.tags.get("PLAYER_ID") === String(playerId) &&
        entity.tags.get("CARDTYPE") === "PLAYER"
      ) {
        return id
      }
    }
    return null
  }
}
