import { createCipheriv, createDecipheriv, randomBytes } from "crypto"
import { config } from "dotenv"

config({ path: "../.env" })

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY as string
if (!ENCRYPTION_KEY) {
  console.error("ENCRYPTION_KEY is not set in .env")
  throw new Error("ENCRYPTION_KEY is not set")
}

// for tokens
const ALGORITHM = "aes-256-cbc"
const IV_LENGTH = 16

const encryptToken = (token: string) => {
  try {
    const iv = randomBytes(IV_LENGTH)
    const cipher = createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv)
    let encrypted = cipher.update(token)
    encrypted = Buffer.concat([encrypted, cipher.final()])
    return iv.toString("hex") + ":" + encrypted.toString("hex")
  } catch (error) {
    console.error("[packages/encryption] Encryption failed", error)
    return null
  }
}

const decryptToken = (token: string) => {
  try {
    const textParts = token.split(":")
    const iv = Buffer.from(textParts.shift()!, "hex")
    const encryptedText = Buffer.from(textParts.join(":"), "hex")
    const decipher = createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv)
    let decrypted = decipher.update(encryptedText)
    decrypted = Buffer.concat([decrypted, decipher.final()])
    return decrypted.toString()
  } catch (error) {
    console.error("[packages/encryption] Decryption failed", error)
    return null
  }
}

const encryptPassword = (password: string) => {
  try {
    if (ENCRYPTION_KEY.length !== 32) {
      console.error("[packages/encryption] ENCRYPTION_KEY must be exactly 32 bytes")
      return null
    }

    const nonce = randomBytes(12)
    const cipher = createCipheriv("aes-256-gcm", ENCRYPTION_KEY, nonce)

    // Encrypt directly to buffer - no base64 conversion needed here
    let encrypted = cipher.update(password, "utf8")
    encrypted = Buffer.concat([encrypted, cipher.final()])

    const authTag = cipher.getAuthTag()
    const result = Buffer.concat([nonce, encrypted, authTag])

    return result.toString("base64")
  } catch (error) {
    console.error("[packages/encryption] Encryption failed", error)
    return null
  }
}

const decryptPassword = (password: string) => {
  try {
    if (ENCRYPTION_KEY.length !== 32) {
      console.error("[packages/encryption] ENCRYPTION_KEY must be exactly 32 bytes")
      return null
    }

    const payload = Buffer.from(password, "base64")

    // Use Buffer.subarray instead of Buffer.slice as slice is deprecated in Node.js 20+
    const nonce = payload.subarray(0, 12)
    const authTag = payload.subarray(payload.length - 16)
    const ciphertext = payload.subarray(12, payload.length - 16)

    const decipher = createDecipheriv("aes-256-gcm", ENCRYPTION_KEY, nonce)
    decipher.setAuthTag(authTag)

    let decrypted = decipher.update(ciphertext, undefined, "utf8")
    decrypted += decipher.final("utf8")

    return decrypted
  } catch (error) {
    console.log("error", error)
    console.error("[packages/encryption] Decryption failed", error)
    return null
  }
}

export { decryptPassword, decryptToken, encryptPassword, encryptToken }
