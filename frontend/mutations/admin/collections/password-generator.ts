/**
 * Generates a secure temporary password that meets all requirements:
 * - At least 15 characters
 * - At least one lowercase letter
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
    lowercase[Math.floor(Math.random() * lowercase.length)],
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

  // Combine all characters
  const passwordArray = [...requiredChars, ...remainingChars]

  // Properly shuffle using Fisher-Yates algorithm
  for (let i = passwordArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[passwordArray[i], passwordArray[j]] = [passwordArray[j], passwordArray[i]]
  }

  return passwordArray.join("")
}
