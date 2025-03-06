import React from "react"
import { ContentBlock, PricingCardData } from "@/lib/types/docs"
import PricingCards from "./pricing-cards"

type PricingCardsContentProps = {
  content: ContentBlock
}

const PricingCardsContent: React.FC<PricingCardsContentProps> = ({
  content,
}) => {
  if (
    !content ||
    !content.content ||
    typeof content.content !== "object" ||
    !("cards" in content.content)
  ) {
    console.error("Invalid pricing cards content", content)
    return null
  }

  // @ts-ignore - we know the structure of the content
  const cards: PricingCardData[] = content.content.cards || []

  if (cards.length === 0) {
    return null
  }

  // Ensure each card has a features array
  const processedCards = cards.map((card) => ({
    ...card,
    features: card.features || [],
  }))

  return <PricingCards cards={processedCards} />
}

export default PricingCardsContent
