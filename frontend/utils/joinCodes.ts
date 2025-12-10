// all ai, I have no idea if we even need to do this, but why not, it makes us look more official ig.
// Scramble the 6-digit join code by encoding it into a base62 string with a random-length
// salt prefix and suffix. Result will be 10-30 chars, reversible.
const BASE62_CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

// Return a random base62 string of a given length
function randomBase62(length: number): string {
  let s = ""
  for (let i = 0; i < length; i++) {
    s += BASE62_CHARS[Math.floor(Math.random() * BASE62_CHARS.length)]
  }
  return s
}

// Encode a number as base62, for fixed join code obfuscation
function base62Encode(num: number): string {
  let s = ""
  do {
    s = BASE62_CHARS[num % 62] + s
    num = Math.floor(num / 62)
  } while (num > 0)
  return s
}

// Decode a base62 string to a number
function base62Decode(str: string): number {
  let num = 0
  for (let i = 0; i < str.length; i++) {
    num = num * 62 + BASE62_CHARS.indexOf(str[i])
  }
  return num
}

export function scrambleJoinCode(joinCode: string): string {
  // joinCode is always 6 digits (guaranteed by caller)
  // Let's encode it as a number
  const codeNum = parseInt(joinCode, 10)
  // Base62 encode the 6-digit code (should be 4 chars, always)
  const obfuscated = base62Encode(codeNum).padStart(4, "0")
  // Generate a random salt (min 3, max 13 pre and post)
  // We'll at minimum have 4 obfuscated + 1 saltlen + 3 pre + 3 post = 11
  // SaltLen byte is at index 0, stores preSaltLen (3~13), postSaltLen (3~13) in 1 byte
  // Let's store as one character: first char index for preSalt, second for postSalt

  const minSalt = 3,
    maxSalt = 13
  const preSaltLen = Math.floor(Math.random() * (maxSalt - minSalt + 1)) + minSalt
  const postSaltLen = Math.floor(Math.random() * (maxSalt - minSalt + 1)) + minSalt

  // Encode salt lens to base62 (so in two chars)
  const preSaltChar = BASE62_CHARS[preSaltLen]
  const postSaltChar = BASE62_CHARS[postSaltLen]

  const preSalt = randomBase62(preSaltLen)
  const postSalt = randomBase62(postSaltLen)

  // scrambled format: preSaltChar (1) + postSaltChar (1) + preSalt + obfuscated + postSalt
  // Min length: 1+1+3+4+3=12, Max: 1+1+13+4+13=32 (acceptable, a little outside 30)

  return `${preSaltChar}${postSaltChar}${preSalt}${obfuscated}${postSalt}`
}

export function unscrambleJoinCode(scrambled: string): string {
  // Get salt lengths
  const preSaltLen = BASE62_CHARS.indexOf(scrambled[0])

  // obfuscated portion is always 4 chars long (by padStart in scramble)
  const obfuscatedStart = 2 + preSaltLen
  const obfuscatedEnd = obfuscatedStart + 4

  const obfuscated = scrambled.slice(obfuscatedStart, obfuscatedEnd)

  // decode base62 and pad to 6 digits (join code)
  const num = base62Decode(obfuscated)
  return num.toString().padStart(6, "0")
}
