import fs from "fs/promises"
import path from "path"

export const CHARACTERS_DIR = path.join(process.cwd(), "data", "characters")

export const ensureDirectory = async () => {
  try {
    await fs.access(CHARACTERS_DIR)
  } catch {
    await fs.mkdir(CHARACTERS_DIR, { recursive: true })
  }
}
