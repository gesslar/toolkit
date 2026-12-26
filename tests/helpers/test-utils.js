import {spawnSync} from "node:child_process"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * Test utilities for the toolkit test suite
 */
export class TestUtils {
  /**
   * Get the absolute path to the test fixtures directory
   * @returns {string} Path to fixtures directory
   */
  static getFixturesPath() {
    return path.resolve(__dirname, "../fixtures")
  }

  /**
   * Get the absolute path to a test file in the fixtures directory
   * @param {string} filename - Name of the fixture file
   * @returns {string} Full path to the fixture file
   */
  static getFixturePath(filename) {
    return path.join(this.getFixturesPath(), filename)
  }

  /**
   * Create a temporary testing directory
   * @param {string} name - Name of the testing directory
   * @returns {Promise<string>} Path to the created directory
   */
  static async createTestDir(name) {
    const testDir = await fs.mkdtemp(path.join(os.tmpdir(), `${name}-`))
    return testDir
  }

  /**
   * Clean up a testing directory
   * @param {string} dirPath - Path to directory to clean up
   * @returns {Promise<void>}
   */
  static async cleanupTestDir(dirPath) {
    try {
      await fs.rm(dirPath, { recursive: true, force: true })
    } catch (error) {
      // Ignore cleanup errors in tests
      console.warn(`Warning: Could not clean up test directory ${dirPath}:`, error.message)
    }
  }

  /**
   * Create a test file with content
   * @param {string} filePath - Path where to create the file
   * @param {string} content - Content to write to the file
   * @returns {Promise<void>}
   */
  static async createTestFile(filePath, content) {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(filePath, content, "utf8")
  }

  /**
   * Assert that an error is of expected type and contains expected message
   * @param {Error} error - The error to check
   * @param {new (...args: unknown[]) => Error} expectedType - Expected error constructor
   * @param {string|RegExp} [expectedMessage] - Expected message or pattern
   */
  static assertError(error, expectedType, expectedMessage) {
    if (!(error instanceof expectedType)) {
      throw new Error(`Expected error of type ${expectedType.name}, got ${error.constructor.name}`)
    }

    if (expectedMessage) {
      if (typeof expectedMessage === "string") {
        if (!error.message.includes(expectedMessage)) {
          throw new Error(`Expected error message to contain "${expectedMessage}", got "${error.message}"`)
        }
      } else if (expectedMessage instanceof RegExp) {
        if (!expectedMessage.test(error.message)) {
          throw new Error(`Expected error message to match ${expectedMessage}, got "${error.message}"`)
        }
      }
    }
  }

  /**
   * Run toolkit code in a child Node process and capture its real stdout and
   * stderr separately. Use this when a test cares which stream output lands
   * on, which patching console methods cannot show.
   *
   * @param {string} body - Module source to run. Everything exported by the
   *   node build of the toolkit is available as `toolkit`.
   * @returns {{stdout: string, stderr: string, status: number|null}} The
   *   child's captured streams and exit status.
   */
  static runInChild(body) {
    const index = pathToFileURL(
      path.resolve(__dirname, "../../src/node/index.js")
    ).href
    const source = `import * as toolkit from ${JSON.stringify(index)}\n${body}`
    const {stdout, stderr, status} = spawnSync(
      process.execPath,
      ["--input-type=module", "-e", source],
      {encoding: "utf8"}
    )

    return {stdout, stderr, status}
  }

  /**
   * Sleep for a specified number of milliseconds
   * @param {number} ms - Milliseconds to sleep
   * @returns {Promise<void>}
   */
  static async sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * Determines if a path is root. That is all. Eat your yoghurt.
   *
   * @static
   * @param {string} p - The path to check if it's root.
   * @returns {boolean} yay or nay tis rootzilla
   */
  static isRootPath = p => path.parse(p)?.root === p

  /**
   * Does this string make me look root beer?
   *
   * @static
   * @param {string} p - The path to check if begins with a root.
   * @returns {boolean} A boolean is a binary value of yes or no, true or false, chicken and egg.
   */
  static startsWithRoot = p => /^([a-zA-Z]:\\|\/)/.test(p)
}
