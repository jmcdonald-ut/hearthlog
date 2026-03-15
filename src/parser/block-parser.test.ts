import { parseBlocks } from "./block-parser"
import { tokenizeLines } from "./tokenizer"
import { describe, expect, it } from "bun:test"

function parse(raw: string) {
  const lines = raw.split("\n").filter(Boolean)
  const tokens = tokenizeLines(lines)
  return parseBlocks(tokens)
}

describe("parseBlocks", () => {
  it("parses CREATE_GAME with GameEntity and Players", () => {
    const result = parse(`
D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintPower() -     GameEntity EntityID=1
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=GAME
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=ZONE value=PLAY
D 14:28:12.6252790 GameState.DebugPrintPower() -     Player EntityID=2 PlayerID=1 GameAccountId=[hi=123 lo=456]
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CONTROLLER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=PLAYER
D 14:28:12.6252790 GameState.DebugPrintPower() -     Player EntityID=3 PlayerID=2 GameAccountId=[hi=123 lo=789]
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=PLAYER
`)

    expect(result.createGameLines).not.toBeNull()
    expect(result.createGameLines!.gameEntityId).toBe(1)
    expect(result.createGameLines!.gameEntityTags).toEqual({
      CARDTYPE: "GAME",
      ZONE: "PLAY",
    })
    expect(result.createGameLines!.players).toHaveLength(2)
    expect(result.createGameLines!.players[0].entityId).toBe(2)
    expect(result.createGameLines!.players[0].playerId).toBe(1)
    expect(result.createGameLines!.players[1].entityId).toBe(3)
    expect(result.createGameLines!.players[1].playerId).toBe(2)
  })

  it("parses FULL_ENTITY in CREATE_GAME region", () => {
    const result = parse(`
D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME
D 14:28:12.6252790 GameState.DebugPrintPower() -     GameEntity EntityID=1
D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=GAME
D 14:28:12.6252790 GameState.DebugPrintPower() - FULL_ENTITY - Creating ID=4 CardID=
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=DECK
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ENTITY_ID value=4
`)

    expect(result.createGameLines!.fullEntities).toHaveLength(1)
    expect(result.createGameLines!.fullEntities[0].id).toBe(4)
    expect(result.createGameLines!.fullEntities[0].tags["ZONE"]).toBe("DECK")
  })

  it("parses BLOCK_START/BLOCK_END", () => {
    const result = parse(`
D 14:28:12.6252790 GameState.DebugPrintPower() - BLOCK_START BlockType=TRIGGER Entity=1 EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=6 Target=0 SubOption=-1 TriggerKeyword=TAG_NOT_SET
D 14:28:12.6252790 GameState.DebugPrintPower() - BLOCK_END
`)

    expect(result.rootChildren).toHaveLength(1)
    expect(result.rootChildren[0].kind).toBe("block")
    if (result.rootChildren[0].kind === "block") {
      expect(result.rootChildren[0].block.blockType).toBe("TRIGGER")
    }
  })

  it("parses TAG_CHANGE outside blocks", () => {
    const result = parse(`
D 14:28:12.6252790 GameState.DebugPrintPower() - TAG_CHANGE Entity=GameEntity tag=STEP value=BEGIN_MULLIGAN
`)

    expect(result.rootChildren).toHaveLength(1)
    expect(result.rootChildren[0].kind).toBe("tag_change")
    if (result.rootChildren[0].kind === "tag_change") {
      expect(result.rootChildren[0].tag).toBe("STEP")
      expect(result.rootChildren[0].value).toBe("BEGIN_MULLIGAN")
    }
  })

  it("parses TAG_CHANGE inside blocks", () => {
    const result = parse(`
D 14:28:12.6252790 GameState.DebugPrintPower() - BLOCK_START BlockType=TRIGGER Entity=1 EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=-1 Target=0 SubOption=-1 TriggerKeyword=TAG_NOT_SET
D 14:28:12.6252790 GameState.DebugPrintPower() -     TAG_CHANGE Entity=3 tag=CURRENT_PLAYER value=1
D 14:28:12.6252790 GameState.DebugPrintPower() -     TAG_CHANGE Entity=1 tag=TURN value=1
D 14:28:12.6252790 GameState.DebugPrintPower() - BLOCK_END
`)

    expect(result.rootChildren).toHaveLength(1)
    if (result.rootChildren[0].kind === "block") {
      expect(result.rootChildren[0].block.children).toHaveLength(2)
      expect(result.rootChildren[0].block.children[0].kind).toBe("tag_change")
    }
  })

  it("parses nested blocks", () => {
    const result = parse(`
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=PLAY Entity=72 EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=0 SubOption=-1
D 14:29:07.6301070 GameState.DebugPrintPower() -     BLOCK_START BlockType=POWER Entity=72 EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=0 SubOption=-1
D 14:29:07.6301070 GameState.DebugPrintPower() -         TAG_CHANGE Entity=2 tag=TEMP_RESOURCES value=1
D 14:29:07.6301070 GameState.DebugPrintPower() -     BLOCK_END
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END
`)

    expect(result.rootChildren).toHaveLength(1)
    if (result.rootChildren[0].kind === "block") {
      const outer = result.rootChildren[0].block
      expect(outer.blockType).toBe("PLAY")
      expect(outer.children).toHaveLength(1)
      if (outer.children[0].kind === "block") {
        expect(outer.children[0].block.blockType).toBe("POWER")
        expect(outer.children[0].block.children).toHaveLength(1)
      }
    }
  })

  it("parses SHOW_ENTITY with tags", () => {
    const result = parse(`
D 14:28:12.6252790 GameState.DebugPrintPower() - SHOW_ENTITY - Updating Entity=40 CardID=VAC_521
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CONTROLLER value=2
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=CARDTYPE value=MINION
D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=COST value=3
`)

    expect(result.rootChildren).toHaveLength(1)
    if (result.rootChildren[0].kind === "show_entity") {
      expect(result.rootChildren[0].cardId).toBe("VAC_521")
      expect(result.rootChildren[0].tags["CARDTYPE"]).toBe("MINION")
      expect(result.rootChildren[0].tags["COST"]).toBe("3")
    }
  })

  it("parses META_DATA", () => {
    const result = parse(`
D 14:29:07.6301070 GameState.DebugPrintPower() - META_DATA - Meta=SLUSH_TIME Data=3000 InfoCount=1
`)

    expect(result.rootChildren).toHaveLength(1)
    if (result.rootChildren[0].kind === "meta_data") {
      expect(result.rootChildren[0].meta).toBe("SLUSH_TIME")
      expect(result.rootChildren[0].data).toBe(3000)
    }
  })

  it("parses BLOCK_START with complex entity refs", () => {
    const result = parse(`
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_START BlockType=PLAY Entity=[entityName=Wish Upon a Star id=61 zone=HAND zonePos=2 cardId=TOY_877 player=2] EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=[entityName=Lunarwing Messenger id=26 zone=PLAY zonePos=1 cardId=EDR_449 player=1] SubOption=-1
D 14:29:07.6301070 GameState.DebugPrintPower() - BLOCK_END
`)

    expect(result.rootChildren).toHaveLength(1)
    if (result.rootChildren[0].kind === "block") {
      const block = result.rootChildren[0].block
      expect(block.entity).toEqual({
        kind: "complex",
        id: 61,
        name: "Wish Upon a Star",
        zone: "HAND",
        cardId: "TOY_877",
        player: 2,
      })
      expect(block.target).toEqual({
        kind: "complex",
        id: 26,
        name: "Lunarwing Messenger",
        zone: "PLAY",
        cardId: "EDR_449",
        player: 1,
      })
    }
  })

  it("handles unclosed blocks gracefully", () => {
    const result = parse(`
D 14:28:12.6252790 GameState.DebugPrintPower() - BLOCK_START BlockType=TRIGGER Entity=1 EffectCardId=System.Collections.Generic.List\`1[System.String] EffectIndex=0 Target=0 SubOption=-1 TriggerKeyword=TAG_NOT_SET
D 14:28:12.6252790 GameState.DebugPrintPower() -     TAG_CHANGE Entity=1 tag=TURN value=1
`)

    // Should still produce output without crashing
    expect(result.rootChildren).toHaveLength(1)
    if (result.rootChildren[0].kind === "block") {
      expect(result.rootChildren[0].block.children).toHaveLength(1)
    }
  })
})
