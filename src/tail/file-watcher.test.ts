import { LogFileWatcher } from "./file-watcher"
import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

describe("LogFileWatcher", () => {
  let tmpDir: string
  let filePath: string

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fw-test-"))
    filePath = path.join(tmpDir, "Power.log")
  })

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it("reads existing file content on start", async () => {
    fs.writeFileSync(filePath, "line1\nline2\n")

    const collected: string[][] = []
    const watcher = new LogFileWatcher(
      filePath,
      (lines) => collected.push(lines),
      () => {},
    )

    watcher.start()

    // Wait for initial read
    await new Promise((r) => setTimeout(r, 100))
    watcher.stop()

    expect(collected.length).toBeGreaterThanOrEqual(1)
    const allLines = collected.flat()
    expect(allLines).toContain("line1")
    expect(allLines).toContain("line2")
  })

  it("detects new data appended to file", async () => {
    fs.writeFileSync(filePath, "line1\n")

    const collected: string[][] = []
    const watcher = new LogFileWatcher(
      filePath,
      (lines) => collected.push(lines),
      () => {},
    )

    watcher.start()
    await new Promise((r) => setTimeout(r, 100))

    // Append more data
    fs.appendFileSync(filePath, "line2\nline3\n")
    await new Promise((r) => setTimeout(r, 200))

    watcher.stop()

    const allLines = collected.flat()
    expect(allLines).toContain("line1")
    expect(allLines).toContain("line2")
    expect(allLines).toContain("line3")
  })

  it("handles partial lines", async () => {
    fs.writeFileSync(filePath, "complete\nparti")

    const collected: string[][] = []
    const watcher = new LogFileWatcher(
      filePath,
      (lines) => collected.push(lines),
      () => {},
    )

    watcher.start()
    await new Promise((r) => setTimeout(r, 100))

    // Only "complete" should have been emitted, "parti" is buffered
    const allLines = collected.flat()
    expect(allLines).toContain("complete")
    expect(allLines).not.toContain("parti")

    // Complete the partial line
    fs.appendFileSync(filePath, "al_line\n")
    await new Promise((r) => setTimeout(r, 200))

    watcher.stop()

    const finalLines = collected.flat()
    expect(finalLines).toContain("partial_line")
  })

  it("calls onReset when file shrinks", async () => {
    fs.writeFileSync(filePath, "line1\nline2\nline3\n")

    let resetCount = 0
    const watcher = new LogFileWatcher(
      filePath,
      () => {},
      () => {
        resetCount++
      },
    )

    watcher.start()
    await new Promise((r) => setTimeout(r, 100))

    // Replace file with smaller content
    fs.writeFileSync(filePath, "new\n")
    await new Promise((r) => setTimeout(r, 200))

    watcher.stop()

    expect(resetCount).toBeGreaterThanOrEqual(1)
  })

  it("watches parent directory when file does not exist", async () => {
    const collected: string[][] = []
    const watcher = new LogFileWatcher(
      filePath,
      (lines) => collected.push(lines),
      () => {},
    )

    // File doesn't exist yet
    watcher.start()
    await new Promise((r) => setTimeout(r, 100))

    // Create file
    fs.writeFileSync(filePath, "created_line\n")
    await new Promise((r) => setTimeout(r, 200))

    watcher.stop()

    const allLines = collected.flat()
    expect(allLines).toContain("created_line")
  })

  it("switchFile stops old watcher and starts new one", async () => {
    fs.writeFileSync(filePath, "old_file\n")
    const newPath = path.join(tmpDir, "Power2.log")
    fs.writeFileSync(newPath, "new_file\n")

    let resetCount = 0
    const collected: string[][] = []
    const watcher = new LogFileWatcher(
      filePath,
      (lines) => collected.push(lines),
      () => {
        resetCount++
      },
    )

    watcher.start()
    await new Promise((r) => setTimeout(r, 100))

    watcher.switchFile(newPath)
    await new Promise((r) => setTimeout(r, 100))

    watcher.stop()

    expect(resetCount).toBeGreaterThanOrEqual(1)
    const allLines = collected.flat()
    expect(allLines).toContain("new_file")
  })
})
