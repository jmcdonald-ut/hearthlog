import { parseEntityRef } from "./tokenizer"

import type { EntityRef, GameOption, OptionTarget, TurnOptions } from "@/types"

const HEADER_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintOptions\(\) - id=(\d+)\s*$/

const OPTION_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintOptions\(\) -\s+option (\d+) type=(\S+) mainEntity=(.*?) error=(\S+) errorParam=(.*?)\s*$/

const TARGET_RE =
  /^D \d{2}:\d{2}:\d{2}\.\d+ GameState\.DebugPrintOptions\(\) -\s+target (\d+) entity=(.*?) error=(\S+) errorParam=(.*?)\s*$/

function refToEntityRef(raw: string): EntityRef | null {
  if (!raw || raw === "" || raw === "[]") return null
  const parsed = parseEntityRef(raw)
  switch (parsed.kind) {
    case "id":
      return { id: parsed.id, name: "", cardId: "" }
    case "complex":
      return { id: parsed.id, name: parsed.name, cardId: parsed.cardId }
    case "name":
      return { id: 0, name: parsed.name, cardId: "" }
  }
}

export function parseGameOptions(rawLines: string[]): TurnOptions[] {
  const results: TurnOptions[] = []
  let current: TurnOptions | null = null
  let currentOption: GameOption | null = null

  for (const line of rawLines) {
    let m: RegExpMatchArray | null

    m = line.match(HEADER_RE)
    if (m) {
      if (current) results.push(current)
      current = { id: parseInt(m[1], 10), options: [] }
      currentOption = null
      continue
    }

    m = line.match(OPTION_RE)
    if (m && current) {
      currentOption = {
        index: parseInt(m[1], 10),
        type: m[2] as GameOption["type"],
        mainEntity: refToEntityRef(m[3]),
        error: m[4],
        targets: [],
      }
      current.options.push(currentOption)
      continue
    }

    m = line.match(TARGET_RE)
    if (m && currentOption) {
      const target: OptionTarget = {
        entity: refToEntityRef(m[2]) ?? { id: 0, name: "", cardId: "" },
        error: m[3],
      }
      currentOption.targets.push(target)
    }
  }

  if (current) results.push(current)
  return results
}
