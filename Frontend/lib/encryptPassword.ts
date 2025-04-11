"server-only"

import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { createCipheriv, randomBytes } from "crypto"

export async function encryptPassword(password: string) {
  const key = getPrivateEnv("ENCRYPTION_KEY")
  if (!key) {
    return { data: null, error: "ENCRYPTION_KEY is not set" }
  }

  try {
    // Ensure key is exactly 32 bytes (AES-256)
    if (key.length !== 32) {
      return { data: null, error: "ENCRYPTION_KEY must be exactly 32 bytes" }
    }

    // Create a random nonce
    const nonce = randomBytes(12) // GCM nonce is typically 12 bytes

    // Create cipher
    const cipher = createCipheriv("aes-256-gcm", key, nonce)

    // Encrypt the password
    let encrypted = cipher.update(password, "utf8", "base64")
    encrypted += cipher.final("base64")

    // Get the authentication tag
    const authTag = cipher.getAuthTag()

    // Combine nonce, encrypted data, and auth tag
    const result = Buffer.concat([
      nonce,
      Buffer.from(encrypted, "base64"),
      authTag,
    ])

    return {
      data: result.toString("base64"),
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Encryption failed",
    }
  }
}
