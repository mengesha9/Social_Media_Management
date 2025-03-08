import { PricingCardData } from "@/lib/types/docs"

/**
 * Parses pricing cards data from markdown content
 * The format should be:
 *
 * ```pricing-cards
 * - title: Basic
 *   price: $17
 *   period: /hour
 *   features:
 *     - Access to one agent
 *     - Capped at 40 hours/week
 *   popular: false
 *
 * - title: Growth
 *   price: $2,000
 *   period: /month
 *   features:
 *     - Access to one agent
 *     - 24/7 uncapped usage
 *     - Advanced analytics
 *     - Slack Connect priority support
 *   popular: true
 *
 * - title: Enterprise
 *   price: Custom
 *   period: pricing
 *   features:
 *     - For large-scale teams
 *     - Custom needs
 *     - Contact us for details
 *   popular: false
 * ```
 */
export function extractPricingCardsData(
  content: string
): PricingCardData[] | null {
  // Check if the content contains pricing cards
  const pricingCardsRegex = /```pricing-cards\s+([\s\S]*?)```/g
  const match = pricingCardsRegex.exec(content)

  if (!match) {
    return null
  }

  const pricingCardsContent = match[1]
  const cards: PricingCardData[] = []

  // Split the content by card entries (starting with '- title:')
  const cardEntries = pricingCardsContent.split(/(?=^\s*-\s*title:)/m)

  for (const entry of cardEntries) {
    if (!entry.trim()) continue

    // Extract card properties
    const titleMatch = entry.match(/title:\s*(.+)$/m)
    const priceMatch = entry.match(/price:\s*(.+)$/m)
    const periodMatch = entry.match(/period:\s*(.+)$/m)
    const popularMatch = entry.match(/popular:\s*(true|false)$/m)
    const ctaTextMatch = entry.match(/ctaText:\s*(.+)$/m)
    const ctaLinkMatch = entry.match(/ctaLink:\s*(.+)$/m)

    // Extract features
    const featuresSection = entry.match(
      /features:\s*([\s\S]*?)(?=^\s*(?:-\s*\w+:|$))/m
    )
    const features: string[] = []

    if (featuresSection && featuresSection[1]) {
      const featureLines = featuresSection[1].split("\n")
      for (const line of featureLines) {
        const featureMatch = line.match(/^\s*-\s*(.+)$/)
        if (featureMatch) {
          features.push(featureMatch[1].trim())
        }
      }
    }

    if (titleMatch && priceMatch) {
      cards.push({
        title: titleMatch[1].trim(),
        price: priceMatch[1].trim(),
        period: periodMatch ? periodMatch[1].trim() : undefined,
        features,
        isPopular: popularMatch ? popularMatch[1] === "true" : false,
        ctaText: ctaTextMatch ? ctaTextMatch[1].trim() : undefined,
        ctaLink: ctaLinkMatch ? ctaLinkMatch[1].trim() : undefined,
      })
    }
  }

  return cards.length > 0 ? cards : null
}

/**
 * Replaces pricing cards delimiters with empty string
 */
export function removePricingCardsDelimiters(content: string): string {
  return content.replace(/```pricing-cards\s+([\s\S]*?)```/g, "")
}
