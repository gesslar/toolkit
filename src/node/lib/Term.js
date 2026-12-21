import c from "@gesslar/colours"
import console, {Console} from "node:console"
import process from "node:process"
import {Writable} from "node:stream"
import {stripVTControlCharacters} from "node:util"
import supportsColor from "supports-color"
import fs from "node:fs"

import Promised from "../../browser/lib/Promised.js"
import Time from "../../browser/lib/Time.js"
import Sass from "./Sass.js"

const writeWait = new Int32Array(new SharedArrayBuffer(4))

c.alias.set("success", "{F035}")
c.alias.set("info", "{F033}")
c.alias.set("warn", "{F214}")
c.alias.set("error", "{F124}")

c.alias.set("debug", "{F033}")

c.alias.set("modified", "{F099}")

c.alias.set("muted", "{F244}")
c.alias.set("bold", "{<B}")
c.alias.set("dim", "{<D}")

/**
 * Terminal output utilities with ANSI colour support.
 *
 * Provides console logging wrappers, cursor control, and formatted message
 * output with colour styling via `@gesslar/colours`.
 */
export default class Term {
  static #cache = new Map()

  static #preformat(text) {
    return this.hasColor
      ? text
      : stripVTControlCharacters(text)
  }

  /**
   * Terminal width in columns.
   *
   * @type {number | undefined}
   */
  static get columns() {
    return process.stdout.columns
  }

  /**
   * Terminal height in rows.
   *
   * @type {number | undefined}
   */
  static get rows() {
    return process.stdout.rows
  }

  /**
   * Terminal dimensions as an object.
   *
   * @type {{columns: number | undefined, rows: number | undefined}}
   */
  static get dim() {
    return {columns: this.columns, rows: this.rows}
  }

  /**
   * Whether the terminal is interactive (TTY and not in CI).
   *
   * @type {boolean}
   */
  static get isInteractive() {
    return this.#cache.has("isInteractive")
      ? this.#cache.get("isInteractive")
      : this.#cache.set("isInteractive", Boolean(process.stdout.isTTY && !process.env.CI)).get("isInteractive")
  }

  /**
   * Whether the terminal supports color output.
   *
   * Honours the `NO_COLOR` convention (https://no-color.org): when `NO_COLOR`
   * is present and not an empty string, colour is disabled. `FORCE_COLOR` takes
   * precedence over `NO_COLOR` (matching Node/`supports-color`). `supports-color`
   * itself does not implement `NO_COLOR`, so the check lives here.
   *
   * @type {boolean}
   */
  static get hasColor() {
    if(this.#cache.has("hasColor"))
      return this.#cache.get("hasColor")

    const forced = "FORCE_COLOR" in process.env
    const noColor = !forced
      && typeof process.env.NO_COLOR === "string"

    const supported = noColor
      ? false
      : Boolean(supportsColor.stdout)

    return this.#cache.set("hasColor", supported).get("hasColor")
  }

  /**
   * Log an informational message.
   *
   * @param {...unknown} [arg] - Values to log.
   */
  static log(...arg) {
    console.log(...arg)
  }

  /**
   * Log an informational message.
   *
   * @param {...unknown} [arg] - Values to log.
   */
  static info(...arg) {
    console.info(...arg)
  }

  /**
   * Log a warning message.
   *
   * @param {...unknown} [arg] - Warning text / object.
   */
  static warn(...arg) {
    console.warn(...arg)
  }

  /**
   * Log an error message (plus optional details).
   *
   * @param {...unknown} [arg] - Values to log.
   */
  static error(...arg) {
    console.error(...arg)
  }

  /**
   * Log a debug message (no-op unless console.debug provided/visible by env).
   *
   * @param {...unknown} [arg] - Values to log.
   */
  static debug(...arg) {
    console.debug(...arg)
  }

  /**
   * Start a console group for indented output.
   *
   * @param {...unknown} [arg] - Optional group label.
   */
  static group(...arg) {
    console.group(...arg)
  }

  /**
   * End the current console group.
   */
  static groupEnd() {
    console.groupEnd()
  }

  /**
   * Display tabular data as a table.
   *
   * @param {object | Array} tabularData - Object or array to display.
   * @param {object} [options] - Table options.
   * @param {Array<string>} [options.properties] - Optional column properties to display.
   * @param {boolean} [options.showHeader=false] - Whether to show the header row with column names.
   * @param {boolean} [options.quotedStrings=false] - Whether to show quotes around strings.
   */
  static table(tabularData, options = {}) {
    const {properties, showHeader = false, quotedStrings = false} = options

    if(showHeader && quotedStrings) {
      // Simple case: use default console.table
      console.table(tabularData, properties)

      return
    }

    // Capture console.table output
    let output = ""
    const stream = new Writable({
      write(chunk, encoding, callback) {
        output += chunk.toString()
        callback()
      }
    })

    // Make stream appear as a TTY to preserve colors
    stream.isTTY = true
    stream.columns = process.stdout.columns
    stream.rows = process.stdout.rows
    stream.getColorDepth = () => process.stdout.getColorDepth?.() ?? 8

    const tempConsole = new Console(stream)

    tempConsole.table(tabularData, properties)

    // Process output
    let processed = output

    // Remove quotes if requested
    if(!quotedStrings) {
      // Replace 'string' with string + 2 spaces to maintain alignment
      // Use a more precise regex to avoid matching color codes
      processed = processed.replace(/'([^']*)'/g, (match, content) => {
        // Add 2 spaces to compensate for removed quotes
        return content + "  "
      })
    }

    // Remove header row and separator line
    const lines = processed.split("\n")

    if(lines.length > 3 && !showHeader) {
      // Remove the header row (line 1) and separator (line 2)
      // Keep: top border (line 0), data rows (line 3+)
      const modified = [lines[0], ...lines.slice(3)]

      this.write(modified.join("\n"))
    } else if(showHeader) {
      // Keep header but remove quotes if requested
      this.write(processed)
    } else {
      // Fallback: just output as-is if format unexpected
      this.write(processed)
    }
  }

  /**
   * Emit a status line to the terminal.
   *
   * Accepts either a plain string or an array of message segments (see
   * `terminalMessage()` for formatting options). If `silent` is true, output
   * is suppressed.
   *
   * This is a convenient shortcut for logging status updates, with optional
   * formatting and easy suppression.
   *
   * @param {string | Array<string | [string, string]>} args - Message or segments.
   * @param {object} [options] - Behaviour flags.
   * @param {boolean} options.silent - When true, suppress output.
   * @returns {undefined}
   */
  static status(args, {silent=false} = {}) {
    if(silent)
      return

    return Term.info(Term.terminalMessage(args))
  }

  /**
   * Constructs a formatted status line with optional colour styling.
   *
   * Input forms:
   *  - string: printed as-is
   *  - array: each element is either:
   *    - a plain string (emitted unchanged), or
   *    - a tuple: [colourCode, text] where `colourCode` is a colour alias
   *        (e.g. success, info, warn, error, modified) or any valid
   *        `@gesslar/colours` format string.
   *    - a tuple: [colourCode, text, [openBracket, closeBracket]] for custom
   *        brackets around the colourised text.
   *
   * The function performs a shallow validation: tuple elements must both be
   * strings; otherwise a TypeError is thrown. Nested arrays beyond depth 1 are
   * not supported.
   *
   * Recursion: array input is normalised into a single string then re-dispatched
   * through `status` to leverage the string branch (keeps logic DRY).
   *
   * @param {string | Array<string | [string, string] | [string, string, [string, string]]>} argList - Message spec.
   * @returns {string} The formatted message string.
   */
  static terminalMessage(argList) {
    if(typeof argList === "string")
      return argList

    if(Array.isArray(argList)) {
      const message = argList
        .map(args => {
          // Bracketed
          if(Array.isArray(args))

            if(args.length === 3 && Array.isArray(args[2]))
              return Term.terminalBracket(args)

            else
              return Term.terminalBracket([...args])

          // Plain string, no decoration
          if(typeof args === "string")
            return args
        })
        .join(" ")

      return Term.terminalMessage(message)
    }

    throw Sass.new("Invalid arguments passed to terminalMessage")
  }

  /**
   * Construct a single coloured bracketed segment from a tuple specifying
   * the colour code and text. The first element is a colour code that can be
   * a predefined alias (success, info, warn, error, modified) or any valid
   * `@gesslar/colours` format string. The brackets are coloured while the
   * inner text remains uncoloured.
   *
   * Input validation: colourCode and text must both be strings; otherwise
   * a `Sass` error is thrown.
   *
   * Example:
   *  terminalBracket(["success", "COMPILED"]) → "[COMPILED]" with green
   *  brackets (assuming colour support is available in the terminal).
   *
   *  terminalBracket(["info", "STATUS", ["<", ">"]]) → "<STATUS>" with blue
   *  angle brackets.
   *
   * This method does not append trailing spaces; callers are responsible for
   * joining multiple segments with appropriate separators.
   *
   * @param {[string, string, [string, string]?]} parts - Tuple: [colourCode, text, brackets?].
   * @returns {string} Colourised bracketed segment (e.g. "[TEXT]").
   * @throws {Sass} If colourCode or text is not a string.
   */
  static terminalBracket([colourCode="", text, brackets=["[","]"]]) {
    if(!(typeof colourCode === "string" && typeof text === "string"))
      throw Sass.new("Each element must be a string.")

    return this.#preformat(c`{${colourCode}}${brackets[0]}{/}${text}{${colourCode}}${brackets[1]}{/}`)
  }

  /**
   * ANSI escape sequence to move cursor to start of line.
   *
   * @type {string}
   */
  static get start() {
    return `\r`
  }

  /**
   * Move cursor to start of line (interactive terminals only).
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static moveStart() {
    this.isInteractive && this.write(this.start)

    return this
  }

  /**
   * ANSI escape sequence to move cursor to end of line.
   *
   * @type {string}
   */
  static get end() {
    return `\x1b[${this.columns}G`
  }

  /**
   * Move cursor to end of line (interactive terminals only).
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static moveEnd() {
    this.isInteractive && this.write(this.end)

    return this
  }

  /**
   * ANSI escape sequence to move cursor up one line.
   *
   * @type {string}
   */
  static get up() {
    return `\x1b[1A`
  }

  /**
   * Move cursor up by specified number of lines (interactive terminals only).
   *
   * @param {number} num - Number of lines to move up.
   * @returns {typeof Term} The Term class for chaining.
   */
  static moveUp(num) {
    this.isInteractive && this.write(this.up.repeat(num))

    return this
  }

  /**
   * Hide the terminal cursor (interactive terminals only).
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static hideCursor() {
    this.isInteractive && this.write("\x1b[?25l")

    return this
  }

  /**
   * Show the terminal cursor (interactive terminals only).
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static showCursor() {
    this.isInteractive && this.write("\x1b[?25h")

    return this
  }

  /**
   * Whether the terminal is in character (raw) input mode.
   *
   * @type {boolean}
   */
  static get isCharMode() {
    if(!this.isInteractive)
      return false

    return process.stdin.isRaw
  }

  /**
   * Whether the terminal is in line (buffered) input mode.
   *
   * @type {boolean}
   */
  static get isLineMode() {
    if(!this.isInteractive)
      return false

    return !this.isCharMode
  }

  /**
   * Set terminal to character mode (raw input, interactive terminals only).
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static setCharMode() {
    this.isInteractive && process.stdin.setRawMode(true)

    return this
  }

  /**
   * Set terminal to line mode (buffered input, interactive terminals only).
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static setLineMode() {
    this.isInteractive && process.stdin.setRawMode(false)

    return this
  }

  /**
   * Clear the current line (interactive terminals only).
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static clearLine() {
    this.isInteractive && this.write(`\x1b[2K`)

    return this
  }

  /**
   * Clear multiple lines by moving up and clearing each (interactive terminals only).
   *
   * @param {number} num - Number of lines to clear.
   * @returns {typeof Term} The Term class for chaining.
   */
  static clearLines(num) {
    while(num--)
      this.clearLine().moveUp()

    return this
  }

  /**
   * Write synchronously to stdout, waiting for slow readers as needed.
   *
   * @param {string} output - The string to write.
   * @returns {typeof Term} The Term class for chaining.
   */
  static write(output) {
    const bytes = Buffer.from(output)
    let offset = 0
    let delay = 1

    while(offset < bytes.length) {
      try {
        const written = fs.writeSync(1, bytes, offset, bytes.length - offset)

        if(written === 0)
          throw new Error("stdout write made no progress")

        offset += written
        delay = 1
      } catch(error) {
        if(error.code !== "EAGAIN" && error.code !== "EWOULDBLOCK")
          throw error

        // Keep writes ordered without spinning while the pipe is full.
        Atomics.wait(writeWait, 0, 0, delay)
        delay = Math.min(delay * 2, 16)
      }
    }

    return this
  }

  /**
   * Returns a promise that resolves with the next chunk of data from stdin.
   * If in Char Mode, it resolves on Enter, Ctrl+D, or the ANSI 'R' terminator.
   *
   * @param {(text: string) => boolean} [terminator] - Optional callback to check if input is complete.
   * @param {number} [timeoutMs=0] - Optional timeout in milliseconds. Resolves with empty string if exceeded.
   * @returns {Promise<string>} Resolves with the input data, or empty string on timeout.
   */
  static data(terminator = () => false, timeoutMs = 0) {
    process.stdin.resume()

    return new Promise((resolve, reject) => {
      const chunks = []
      let timer = null

      function onData(chunk) {
        const s = chunk.toString()
        chunks.push(chunk)

        const result = terminator(s)

        if(result)
          return onEnd()

        if(Term.isCharMode) {
          // Resolve on Enter, Ctrl+D
          if(s === "\r" || s === "\n" || s === "\u0004")
            return onEnd()

          // Standard CLI escape: Ctrl+C
          if(s === "\u0003")
            process.exit()
        }
      }

      function onEnd() {
        cleanup()

        const result = (chunks.length > 0 && typeof chunks[0] === "string")
          ? chunks.join("")
          : Buffer.concat(chunks).toString()

        resolve(result)
      }

      function onError(err) {
        cleanup()
        reject(err)
      }

      function cleanup() {
        clearTimeout(timer)
        process.stdin.off("data", onData)
        process.stdin.off("end", onEnd)
        process.stdin.off("error", onError)

        // ALWAYS pause when the specific task is done.
        // It can be resumed by the next caller.
        process.stdin.pause()
      }

      process.stdin.on("data", onData)
      process.stdin.once("end", onEnd)
      process.stdin.once("error", onError)

      if(timeoutMs > 0)
        timer = setTimeout(onEnd, timeoutMs)
    })
  }

  /**
   * Gets the current cursor position in the terminal.
   * Returns [0, 0] for non-interactive terminals or if the terminal does not respond within the timeout.
   *
   * @returns {Promise<[number, number]>} Resolves with [x, y] cursor position.
   */
  static async getCursorPosition() {
    const result = [0, 0]

    if(!this.isInteractive)
      return result

    const prevRawMode = this.isCharMode

    // 1. Force Raw Mode so the terminal sends the report immediately
    this.setCharMode()
    process.stdin.setEncoding("utf8")

    // 2. Start the listener FIRST (do not await yet)
    const dataPromise = this.data((text => {
      return this.isCharMode && text.endsWith("R")
    }).bind(this), 25)

    // 3. Write to stdout AFTER the listener is ready
    this.write("\x1b[6n")

    // 4. Now await the response
    const positionData = await Promised.race([
      Time.after(25),
      dataPromise
    ])

    // 5. Restore the previous mode
    prevRawMode ? this.setCharMode() : this.setLineMode()

    const match = /\x1b\[(?<y>\d+);(?<x>\d+)R/.exec(positionData)

    if(!match)
      return result

    const {x, y} = match.groups

    // ANSI returns [row;col], which is [y;x]
    return [parseInt(x, 10), parseInt(y, 10)]
  }

  /**
   * Spinner animation frames using Braille patterns (widely supported).
   *
   * @type {readonly string[]}
   */
  static spinFrames = Object.freeze(["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"])

  // static async spinimate(delay=300, options = {position: {x: 0,y: 0}}) {
  //   const spinFrames = await this.#spinFrames
  //   const {x, y} = options?.position ?? {}

  //   if(!isNaN(shiftX) && !isNaN(shiftY)) {
  //     setTimeout(delay, () => {

  //     })
  //   }
  // }

  /**
   * Pause stdin, preventing it from emitting data events.
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static pause() {
    process.stdin.pause()

    return this
  }

  /**
   * Resume stdin so it can emit data events.
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static resume() {
    process.stdin.resume()

    return this
  }

  /**
   * Set stdin encoding to UTF-8.
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static utf8() {
    process.stdin.setEncoding("utf8")

    return this
  }

  /**
   * Switch to the alternate screen buffer.
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static altScreen() {
    this.write("\x1b[?1049h")

    return this
  }

  /**
   * Switch back to the main screen buffer.
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static mainScreen() {
    this.write("\x1b[?1049l")

    return this
  }

  /**
   * Queries the terminal to determine whether the alternate screen buffer is currently active.
   * Returns undefined for non-interactive terminals or if the terminal does not respond within the timeout.
   *
   * @returns {Promise<boolean|undefined>} true if in alt screen, false if in main screen, undefined if unknown.
   */
  static async isAltScreen() {
    if(!this.isInteractive)
      return undefined

    const prevRawMode = this.isCharMode

    // 1. Force Raw Mode so the terminal sends the report immediately
    this.setCharMode()
    process.stdin.setEncoding("utf8")

    // 2. Start the listener FIRST (do not await yet)
    const dataPromise = this.data((text => {
      return this.isCharMode && text.endsWith("$y")
    }).bind(this), 25)

    this.write("\x1b[?1049$p")

    const response = await Promised.race([
      Time.after(25),
      dataPromise
    ])

    prevRawMode ? this.setCharMode() : this.setLineMode()

    if(response === "\x1b[?1049;1$y")
      return true

    if(response === "\x1b[?1049;2$y")
      return false

    return undefined
  }

  /**
   * Save the current screen contents.
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static saveScreen() {
    this.write("\x1b[?47h")

    return this
  }

  /**
   * Restore previously saved screen contents.
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static restoreScreen() {
    this.write("\x1b[?47l")

    return this
  }

  /**
   * In interactive terminals, clear the entire screen and move cursor to the home position.
   *
   * @returns {typeof Term} The Term class for chaining.
   */
  static cls() {
    this.isInteractive && this.write("\x1b[2J\x1b[H")

    return this
  }
}
