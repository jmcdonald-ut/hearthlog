import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test"

import { formatOutput, resolveFormat } from "@/output"

describe("resolveFormat", () => {
  it("returns 'json' for 'json' input", () => {
    expect(resolveFormat("json")).toBe("json")
  })

  it("returns 'text' for 'text' input", () => {
    expect(resolveFormat("text")).toBe("text")
  })

  it("returns 'text' for undefined", () => {
    expect(resolveFormat(undefined)).toBe("text")
  })

  it("returns 'text' for unknown input", () => {
    expect(resolveFormat("yaml")).toBe("text")
  })
})

describe("formatOutput", () => {
  let logSpy: ReturnType<typeof spyOn>

  beforeEach(() => {
    logSpy = spyOn(console, "log").mockImplementation(() => {})
  })

  afterEach(() => {
    logSpy.mockRestore()
  })

  it("prints JSON and returns true for json format", () => {
    const result = formatOutput("json", { foo: "bar" })
    expect(result).toBe(true)
    expect(logSpy).toHaveBeenCalledWith(JSON.stringify({ foo: "bar" }, null, 2))
  })

  it("returns false for text format", () => {
    const result = formatOutput("text", { foo: "bar" })
    expect(result).toBe(false)
    expect(logSpy).not.toHaveBeenCalled()
  })
})
