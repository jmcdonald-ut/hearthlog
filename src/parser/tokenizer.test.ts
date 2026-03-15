import { parseEntityRef, tokenizeLine, tokenizeLines } from "./tokenizer"
import { describe, expect, it } from "bun:test"

describe("tokenizeLine", () => {
  it("parses a GameState.DebugPrintPower line", () => {
    const line =
      "D 14:28:12.6252790 GameState.DebugPrintPower() -     TAG_CHANGE Entity=2 tag=PLAYSTATE value=PLAYING "
    const result = tokenizeLine(line)
    expect(result).toEqual({
      timestamp: "14:28:12",
      source: "GameState",
      method: "DebugPrintPower",
      indent: 4,
      payload: "TAG_CHANGE Entity=2 tag=PLAYSTATE value=PLAYING",
    })
  })

  it("parses a PowerTaskList line", () => {
    const line =
      "D 14:28:16.7766510 PowerTaskList.DebugPrintPower() -     TAG_CHANGE Entity=freakbst#1129 tag=CURRENT_PLAYER value=1 "
    const result = tokenizeLine(line)
    expect(result).toEqual({
      timestamp: "14:28:16",
      source: "PowerTaskList",
      method: "DebugPrintPower",
      indent: 4,
      payload: "TAG_CHANGE Entity=freakbst#1129 tag=CURRENT_PLAYER value=1",
    })
  })

  it("parses root-level indent (no leading spaces)", () => {
    const line = "D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME"
    const result = tokenizeLine(line)
    expect(result).toEqual({
      timestamp: "14:28:12",
      source: "GameState",
      method: "DebugPrintPower",
      indent: 0,
      payload: "CREATE_GAME",
    })
  })

  it("parses deeply indented tag lines", () => {
    const line =
      "D 14:28:12.6252790 GameState.DebugPrintPower() -         tag=CARDTYPE value=GAME"
    const result = tokenizeLine(line)
    expect(result).toEqual({
      timestamp: "14:28:12",
      source: "GameState",
      method: "DebugPrintPower",
      indent: 8,
      payload: "tag=CARDTYPE value=GAME",
    })
  })

  it("parses DebugPrintGame lines", () => {
    const line =
      "D 14:28:12.6252790 GameState.DebugPrintGame() - GameType=GT_RANKED"
    const result = tokenizeLine(line)
    expect(result).toEqual({
      timestamp: "14:28:12",
      source: "GameState",
      method: "DebugPrintGame",
      indent: 0,
      payload: "GameType=GT_RANKED",
    })
  })

  it("returns null for non-matching lines", () => {
    expect(tokenizeLine("")).toBeNull()
    expect(tokenizeLine("some random text")).toBeNull()
    expect(
      tokenizeLine(
        "D 14:28:12.6034720 GameState.OnEntityChoices() - id=1 playerId=1 queued",
      ),
    ).toBeNull()
  })

  it("strips trailing whitespace from payload", () => {
    const line = "D 14:28:12.6252790 GameState.DebugPrintPower() - BLOCK_END   "
    const result = tokenizeLine(line)
    expect(result?.payload).toBe("BLOCK_END")
  })
})

describe("tokenizeLines", () => {
  it("filters and parses multiple lines", () => {
    const lines = [
      "D 14:28:12.6034720 GameState.OnEntityChoices() - id=1",
      "D 14:28:12.6252790 GameState.DebugPrintPower() - CREATE_GAME",
      "",
      "D 14:28:12.6252790 GameState.DebugPrintPower() -     tag=ZONE value=PLAY",
    ]
    const result = tokenizeLines(lines)
    expect(result).toHaveLength(2)
    expect(result[0].payload).toBe("CREATE_GAME")
    expect(result[1].payload).toBe("tag=ZONE value=PLAY")
  })

  it("returns empty array for empty input", () => {
    expect(tokenizeLines([])).toEqual([])
  })
})

describe("parseEntityRef", () => {
  it("parses numeric ID", () => {
    expect(parseEntityRef("42")).toEqual({ kind: "id", id: 42 })
  })

  it("parses named entity", () => {
    expect(parseEntityRef("GameEntity")).toEqual({
      kind: "name",
      name: "GameEntity",
    })
  })

  it("parses battletag entity", () => {
    expect(parseEntityRef("Alice#1234")).toEqual({
      kind: "name",
      name: "Alice#1234",
    })
  })

  it("parses UNKNOWN HUMAN PLAYER", () => {
    expect(parseEntityRef("UNKNOWN HUMAN PLAYER")).toEqual({
      kind: "name",
      name: "UNKNOWN HUMAN PLAYER",
    })
  })

  it("parses complex entity ref", () => {
    const raw =
      "[entityName=UNKNOWN ENTITY [cardType=INVALID] id=12 zone=DECK zonePos=0 cardId= player=1]"
    const result = parseEntityRef(raw)
    expect(result).toEqual({
      kind: "complex",
      id: 12,
      name: "UNKNOWN ENTITY [cardType=INVALID]",
      zone: "DECK",
      cardId: "",
      player: 1,
    })
  })

  it("falls back to name for bracket ref without id=", () => {
    const raw = "[someWeirdFormat]"
    const result = parseEntityRef(raw)
    expect(result).toEqual({ kind: "name", name: "[someWeirdFormat]" })
  })

  it("parses complex entity ref with card name and cardId", () => {
    const raw =
      "[entityName=Wish Upon a Star id=61 zone=HAND zonePos=2 cardId=TOY_877 player=2]"
    const result = parseEntityRef(raw)
    expect(result).toEqual({
      kind: "complex",
      id: 61,
      name: "Wish Upon a Star",
      zone: "HAND",
      cardId: "TOY_877",
      player: 2,
    })
  })
})
