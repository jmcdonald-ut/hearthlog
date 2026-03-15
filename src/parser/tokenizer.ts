import type { LogLine, ParsedEntityRef } from "./types"

const LINE_RE =
  /^D (\d{2}:\d{2}:\d{2})\.\d+ (GameState|PowerTaskList)\.(DebugPrint\w+)\(\) - ( *)(.*?)\s*$/

export function tokenizeLine(line: string): LogLine | null {
  const m = line.match(LINE_RE)
  if (!m) return null

  const [, timestamp, source, method, spaces, payload] = m
  return {
    timestamp,
    source: source as LogLine["source"],
    method,
    indent: spaces.length,
    payload,
  }
}

export function tokenizeLines(lines: string[]): LogLine[] {
  const result: LogLine[] = []
  for (const line of lines) {
    const parsed = tokenizeLine(line)
    if (parsed) result.push(parsed)
  }
  return result
}

export function parseEntityRef(raw: string): ParsedEntityRef {
  // Numeric ID only
  const numMatch = raw.match(/^(\d+)$/)
  if (numMatch) return { kind: "id", id: parseInt(numMatch[1], 10) }

  // Complex format: [entityName=... id=N zone=... zonePos=N cardId=... player=N]
  if (raw.startsWith("[")) {
    const idMatch = raw.match(/id=(\d+)/)
    const playerMatch = raw.match(/player=(\d+)\]/)
    const zoneMatch = raw.match(/zone=(\S+)/)
    const cardIdMatch = raw.match(/cardId=(\S*)\s/)

    if (idMatch) {
      // Extract entity name: everything between "entityName=" and " id="
      const nameStart = raw.indexOf("entityName=")
      let name = ""
      if (nameStart !== -1) {
        const afterName = nameStart + "entityName=".length
        const idIdx = raw.indexOf(" id=", afterName)
        if (idIdx !== -1) {
          name = raw.substring(afterName, idIdx)
        }
      }

      return {
        kind: "complex",
        id: parseInt(idMatch[1], 10),
        name,
        zone: zoneMatch?.[1] ?? "",
        cardId: cardIdMatch?.[1] ?? "",
        player: playerMatch ? parseInt(playerMatch[1], 10) : 0,
      }
    }
  }

  // Named entity (battletag, "GameEntity", etc.)
  return { kind: "name", name: raw }
}
