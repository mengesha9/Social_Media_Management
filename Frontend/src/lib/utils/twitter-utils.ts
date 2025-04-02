/**
 * Twitter profile images can't be accessed directly from x.com/username/photo
 * This is a helper function to generate a default Twitter avatar URL
 * using the Twitter API format for default profile images.
 *
 * Since we can't directly fetch Twitter profile images without their API,
 * we're using an SVG data URL to generate the avatar directly, avoiding
 * external domain restrictions with Next.js Image component.
 */
export function getTwitterProfileImageUrl(username: string): string {
  if (!username) return ""

  // Generate a unique but deterministic color based on username
  const hash = username.split("").reduce((acc, char) => {
    return char.charCodeAt(0) + ((acc << 5) - acc)
  }, 0)

  const hue = Math.abs(hash % 360) // Hue value between 0-359
  const saturation = 70
  const lightness = 60

  const initial = username.charAt(0).toUpperCase()

  // Create an SVG data URL
  const svgContent = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="40" height="40">
      <rect width="100" height="100" fill="hsl(${hue}, ${saturation}%, ${lightness}%)" />
      <text x="50" y="50" font-family="Arial, sans-serif" font-size="40" 
        fill="white" text-anchor="middle" dominant-baseline="central" font-weight="bold">
        ${initial}
      </text>
    </svg>
  `

  // Convert SVG to a data URL
  const encodedSvg = encodeURIComponent(svgContent.trim())
    .replace(/%09/g, "") // Remove tabs
    .replace(/%0A/g, "") // Remove newlines
    .replace(/%20/g, " ") // Replace encoded spaces with regular spaces

  return `data:image/svg+xml;charset=UTF-8,${encodedSvg}`
}
