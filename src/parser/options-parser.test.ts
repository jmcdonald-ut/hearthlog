import { parseGameOptions } from "./options-parser"
import { describe, expect, it } from "bun:test"

describe("parseGameOptions", () => {
  it("parses a single options block with END_TURN and POWER options", () => {
    const lines = [
      "D 12:34:56.789 GameState.DebugPrintOptions() - id=3",
      "D 12:34:56.789 GameState.DebugPrintOptions() -   option 0 type=END_TURN mainEntity= error=NONE errorParam=",
      "D 12:34:56.789 GameState.DebugPrintOptions() -   option 1 type=POWER mainEntity=[entityName=Fireball id=42 zone=HAND zonePos=3 cardId=CS2_029 player=1] error=NONE errorParam=",
      "D 12:34:56.789 GameState.DebugPrintOptions() -     target 0 entity=[entityName=Jaina Proudmoore id=64 zone=PLAY zonePos=0 cardId=HERO_08 player=2] error=NONE errorParam=",
      "D 12:34:56.789 GameState.DebugPrintOptions() -     target 1 entity=[entityName=Boulderfist Ogre id=55 zone=PLAY zonePos=1 cardId=CS2_200 player=2] error=NONE errorParam=",
    ]

    const result = parseGameOptions(lines)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe(3)
    expect(result[0].options).toHaveLength(2)

    expect(result[0].options[0].type).toBe("END_TURN")
    expect(result[0].options[0].mainEntity).toBeNull()
    expect(result[0].options[0].error).toBe("NONE")

    expect(result[0].options[1].type).toBe("POWER")
    expect(result[0].options[1].mainEntity).toEqual({
      id: 42,
      name: "Fireball",
      cardId: "CS2_029",
    })
    expect(result[0].options[1].targets).toHaveLength(2)
    expect(result[0].options[1].targets[0].entity.id).toBe(64)
    expect(result[0].options[1].targets[1].entity.id).toBe(55)
  })

  it("parses multiple options blocks", () => {
    const lines = [
      "D 12:34:56.789 GameState.DebugPrintOptions() - id=1",
      "D 12:34:56.789 GameState.DebugPrintOptions() -   option 0 type=END_TURN mainEntity= error=NONE errorParam=",
      "D 12:34:57.789 GameState.DebugPrintOptions() - id=2",
      "D 12:34:57.789 GameState.DebugPrintOptions() -   option 0 type=END_TURN mainEntity= error=NONE errorParam=",
      "D 12:34:57.789 GameState.DebugPrintOptions() -   option 1 type=POWER mainEntity=[entityName=Coin id=68 zone=HAND zonePos=1 cardId=GAME_005 player=2] error=NONE errorParam=",
    ]

    const result = parseGameOptions(lines)
    expect(result).toHaveLength(2)
    expect(result[0].id).toBe(1)
    expect(result[0].options).toHaveLength(1)
    expect(result[1].id).toBe(2)
    expect(result[1].options).toHaveLength(2)
  })

  it("returns empty array for no options lines", () => {
    const lines = [
      "D 12:34:56.789 GameState.DebugPrintPower() -     TAG_CHANGE Entity=GameEntity tag=STEP value=MAIN_READY",
    ]
    expect(parseGameOptions(lines)).toHaveLength(0)
  })

  it("handles options with errors", () => {
    const lines = [
      "D 12:34:56.789 GameState.DebugPrintOptions() - id=5",
      "D 12:34:56.789 GameState.DebugPrintOptions() -   option 0 type=POWER mainEntity=[entityName=Wisp id=30 zone=HAND zonePos=1 cardId=CS2_231 player=1] error=REQ_TARGET errorParam=",
      "D 12:34:56.789 GameState.DebugPrintOptions() -     target 0 entity=[entityName=Ogre id=55 zone=PLAY zonePos=1 cardId=CS2_200 player=2] error=NONE errorParam=",
    ]

    const result = parseGameOptions(lines)
    expect(result[0].options[0].error).toBe("REQ_TARGET")
    expect(result[0].options[0].targets[0].error).toBe("NONE")
  })
})
