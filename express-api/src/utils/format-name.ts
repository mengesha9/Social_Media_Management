export function formatFirstName(fullName: string | null | undefined): string {
  if (!fullName) return "there"
  
  // Get the first name (first word)
  const firstName = fullName.trim().split(/\s+/)[0]
  
  // Capitalize first letter
  return firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase()
}