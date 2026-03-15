import fs from "node:fs"
import path from "node:path"

export class LogFileWatcher {
  private offset = 0
  private partialLine = ""
  private watcher: fs.FSWatcher | null = null
  private parentWatcher: fs.FSWatcher | null = null
  private debounceTimer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private filePath: string,
    private onLines: (lines: string[]) => void,
    private onReset: () => void,
  ) {}

  start(): void {
    if (fs.existsSync(this.filePath)) {
      this.readNewData()
      this.watchFile()
    } else {
      this.watchParentForCreation()
    }
  }

  stop(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    if (this.watcher) {
      this.watcher.close()
      this.watcher = null
    }
    if (this.parentWatcher) {
      this.parentWatcher.close()
      this.parentWatcher = null
    }
  }

  switchFile(newPath: string): void {
    this.stop()
    this.filePath = newPath
    this.offset = 0
    this.partialLine = ""
    this.onReset()
    this.start()
  }

  private watchFile(): void {
    try {
      this.watcher = fs.watch(this.filePath, () => {
        this.scheduleRead()
      })
    } catch {
      // File might have been deleted, watch parent
      this.watchParentForCreation()
    }
  }

  private watchParentForCreation(): void {
    const dir = path.dirname(this.filePath)
    const basename = path.basename(this.filePath)
    if (!fs.existsSync(dir)) return

    try {
      this.parentWatcher = fs.watch(dir, (_event, filename) => {
        if (filename === basename && fs.existsSync(this.filePath)) {
          this.parentWatcher?.close()
          this.parentWatcher = null
          this.offset = 0
          this.partialLine = ""
          this.readNewData()
          this.watchFile()
        }
      })
    } catch {
      // Parent dir might not exist
    }
  }

  private scheduleRead(): void {
    if (this.debounceTimer) return
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null
      this.readNewData()
    }, 50)
  }

  private readNewData(): void {
    let stat: fs.Stats
    try {
      stat = fs.statSync(this.filePath)
    } catch {
      return
    }

    // File was replaced (size decreased)
    if (stat.size < this.offset) {
      this.offset = 0
      this.partialLine = ""
      this.onReset()
    }

    if (stat.size <= this.offset) return

    const fd = fs.openSync(this.filePath, "r")
    try {
      const buf = Buffer.alloc(stat.size - this.offset)
      fs.readSync(fd, buf, 0, buf.length, this.offset)
      this.offset = stat.size

      const text = this.partialLine + buf.toString("utf-8")
      const lines = text.split("\n")

      // Last element is either empty (if text ended with \n) or a partial line
      this.partialLine = lines.pop() ?? ""

      if (lines.length > 0) {
        this.onLines(lines)
      }
    } finally {
      fs.closeSync(fd)
    }
  }
}
