/**
 * Generates a secure temporary password that meets all requirements:
 * - At least 15 characters
 * - At least one capital letter
 * - At least one number
 * - At least one special character
 */
export function generateSecurePassword(length: number = 15): string {
  if (length < 15) {
    throw new Error("Password must be at least 15 characters long")
  }

  const lowercase = "abcdefghijklmnopqrstuvwxyz"
  const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  const numbers = "0123456789"
  const special = "!@#$%^&*()_-+=<>?"

  // Ensure we have at least one of each required character type
  const requiredChars = [
    uppercase[Math.floor(Math.random() * uppercase.length)],
    numbers[Math.floor(Math.random() * numbers.length)],
    special[Math.floor(Math.random() * special.length)],
  ]

  // Add remaining random characters
  const allChars = lowercase + uppercase + numbers + special
  const remainingLength = length - requiredChars.length
  const remainingChars = Array.from(
    { length: remainingLength },
    () => allChars[Math.floor(Math.random() * allChars.length)]
  )

  // Combine and shuffle
  const passwordArray = [...requiredChars, ...remainingChars].sort(
    () => Math.random() - 0.5
  )

  return passwordArray.join("")
}
