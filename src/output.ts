import type { OutputFormat } from "@/types"

export function resolveFormat(format?: string): OutputFormat {
  if (format === "json") return "json"
  return "text"
}

export function formatOutput(format: OutputFormat, data: unknown): boolean {
  if (format === "json") {
    console.log(JSON.stringify(data, null, 2))
    return true
  }
  return false
}
