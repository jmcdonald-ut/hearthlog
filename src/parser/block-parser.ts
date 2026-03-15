import { parseEntityRef } from "./tokenizer"
import type { BlockChild, BlockNode, LogLine, ParsedEntityRef } from "./types"

const BLOCK_START_RE =
  /^BLOCK_START BlockType=(\S+) Entity=(.*?) EffectCardId=\S+ EffectIndex=[-\d]+ Target=(.*?) SubOption=[-\d]+(?:\s+TriggerKeyword=(\S+))?/
const BLOCK_END_RE = /^BLOCK_END$/
const TAG_CHANGE_RE = /^TAG_CHANGE Entity=(.*?) tag=(\S+) value=(.*?)$/
const FULL_ENTITY_RE = /^FULL_ENTITY - Creating ID=(\d+) CardID=(.*)$/
const SHOW_ENTITY_RE = /^SHOW_ENTITY - Updating Entity=(.*?) CardID=(\S+)$/
const TAG_LINE_RE = /^tag=(\S+) value=(.+)$/
const META_DATA_RE = /^META_DATA - Meta=(\S+) Data=(-?\d+) InfoCount=\d+$/
const GAME_ENTITY_RE = /^GameEntity EntityID=(\d+)$/
const PLAYER_RE = /^Player EntityID=(\d+) PlayerID=(\d+) GameAccountId=\[.*\]$/
const CREATE_GAME_RE = /^CREATE_GAME$/

export interface ParseResult {
  rootChildren: BlockChild[]
  blocks: BlockNode[]
  createGameLines: {
    gameEntityId: number
    gameEntityTags: Record<string, string>
    players: Array<{
      entityId: number
      playerId: number
      tags: Record<string, string>
    }>
    fullEntities: Array<{
      id: number
      cardId: string
      tags: Record<string, string>
    }>
  } | null
}

export function parseBlocks(lines: LogLine[]): ParseResult {
  const rootChildren: BlockChild[] = []
  const allBlocks: BlockNode[] = []
  const stack: BlockNode[] = []
  let createGame: ParseResult["createGameLines"] = null

  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const payload = line.payload

    // CREATE_GAME region
    if (CREATE_GAME_RE.test(payload)) {
      const cg = parseCreateGame(lines, i)
      createGame = cg.result
      i = cg.nextIndex
      continue
    }

    // BLOCK_START
    const blockMatch = payload.match(BLOCK_START_RE)
    if (blockMatch) {
      const [, blockType, entityStr, targetStr, triggerKeyword] = blockMatch
      const block: BlockNode = {
        blockType,
        entity: parseEntityRefSafe(entityStr),
        target: parseTarget(targetStr),
        triggerKeyword: triggerKeyword ?? "TAG_NOT_SET",
        timestamp: line.timestamp,
        children: [],
      }
      stack.push(block)
      allBlocks.push(block)
      i++
      continue
    }

    // BLOCK_END
    if (BLOCK_END_RE.test(payload)) {
      const block = stack.pop()
      if (block && stack.length > 0) {
        stack[stack.length - 1].children.push({ kind: "block", block })
      } else if (block) {
        rootChildren.push({ kind: "block", block })
      }
      i++
      continue
    }

    // TAG_CHANGE
    const tagMatch = payload.match(TAG_CHANGE_RE)
    if (tagMatch) {
      const [, entityStr, tag, value] = tagMatch
      const child: BlockChild = {
        kind: "tag_change",
        entity: parseEntityRef(entityStr),
        tag,
        value,
        timestamp: line.timestamp,
      }
      addChild(stack, rootChildren, child)
      i++
      continue
    }

    // FULL_ENTITY
    const fullMatch = payload.match(FULL_ENTITY_RE)
    if (fullMatch) {
      const [, idStr, cardId] = fullMatch
      const tags: Record<string, string> = {}
      i++
      i = collectTags(lines, i, line.indent, tags)
      const child: BlockChild = {
        kind: "full_entity",
        id: parseInt(idStr, 10),
        cardId: cardId.trim(),
        tags,
        timestamp: line.timestamp,
      }
      addChild(stack, rootChildren, child)
      continue
    }

    // SHOW_ENTITY
    const showMatch = payload.match(SHOW_ENTITY_RE)
    if (showMatch) {
      const [, entityStr, cardId] = showMatch
      const tags: Record<string, string> = {}
      i++
      i = collectTags(lines, i, line.indent, tags)
      const child: BlockChild = {
        kind: "show_entity",
        entity: parseEntityRef(entityStr),
        cardId,
        tags,
        timestamp: line.timestamp,
      }
      addChild(stack, rootChildren, child)
      continue
    }

    // META_DATA
    const metaMatch = payload.match(META_DATA_RE)
    if (metaMatch) {
      const [, meta, data] = metaMatch
      const child: BlockChild = {
        kind: "meta_data",
        meta,
        data: parseInt(data, 10),
        timestamp: line.timestamp,
      }
      addChild(stack, rootChildren, child)
      // Skip Info lines that follow META_DATA
      i++
      while (i < lines.length && lines[i].payload.startsWith("Info[")) {
        i++
      }
      continue
    }

    i++
  }

  // Flush any unclosed blocks
  while (stack.length > 0) {
    const block = stack.pop()!
    if (stack.length > 0) {
      stack[stack.length - 1].children.push({ kind: "block", block })
    } else {
      rootChildren.push({ kind: "block", block })
    }
  }

  return { rootChildren, blocks: allBlocks, createGameLines: createGame }
}

function parseCreateGame(
  lines: LogLine[],
  startIdx: number,
): {
  result: ParseResult["createGameLines"]
  nextIndex: number
} {
  let i = startIdx + 1
  let gameEntityId = 0
  const gameEntityTags: Record<string, string> = {}
  const players: Array<{
    entityId: number
    playerId: number
    tags: Record<string, string>
  }> = []
  const fullEntities: Array<{
    id: number
    cardId: string
    tags: Record<string, string>
  }> = []

  while (i < lines.length) {
    const line = lines[i]
    const payload = line.payload

    // GameEntity
    const geMatch = payload.match(GAME_ENTITY_RE)
    if (geMatch) {
      gameEntityId = parseInt(geMatch[1], 10)
      i++
      i = collectTags(lines, i, line.indent, gameEntityTags)
      continue
    }

    // Player
    const plMatch = payload.match(PLAYER_RE)
    if (plMatch) {
      const tags: Record<string, string> = {}
      i++
      i = collectTags(lines, i, line.indent, tags)
      players.push({
        entityId: parseInt(plMatch[1], 10),
        playerId: parseInt(plMatch[2], 10),
        tags,
      })
      continue
    }

    // FULL_ENTITY within CREATE_GAME region
    const fullMatch = payload.match(FULL_ENTITY_RE)
    if (fullMatch) {
      const tags: Record<string, string> = {}
      i++
      i = collectTags(lines, i, line.indent, tags)
      fullEntities.push({
        id: parseInt(fullMatch[1], 10),
        cardId: fullMatch[2].trim(),
        tags,
      })
      continue
    }

    // Anything else at root indent = end of CREATE_GAME region
    if (line.indent === 0) break

    i++
  }

  return {
    result: { gameEntityId, gameEntityTags, players, fullEntities },
    nextIndex: i,
  }
}

function collectTags(
  lines: LogLine[],
  startIdx: number,
  parentIndent: number,
  tags: Record<string, string>,
): number {
  let i = startIdx
  while (i < lines.length) {
    const line = lines[i]
    if (line.indent <= parentIndent) break
    const tagMatch = line.payload.match(TAG_LINE_RE)
    if (tagMatch) {
      tags[tagMatch[1]] = tagMatch[2]
    }
    i++
  }
  return i
}

function addChild(
  stack: BlockNode[],
  rootChildren: BlockChild[],
  child: BlockChild,
): void {
  if (stack.length > 0) {
    stack[stack.length - 1].children.push(child)
  } else {
    rootChildren.push(child)
  }
}

function parseEntityRefSafe(raw: string): ParsedEntityRef | null {
  if (!raw || raw === "0") return null
  return parseEntityRef(raw)
}

function parseTarget(raw: string): ParsedEntityRef | null {
  if (!raw || raw === "0") return null
  return parseEntityRef(raw)
}
