import { SectionContent } from "@/lib/types/docs"
import PricingCardsContent from "../contents/pricing-cards-content"

type PricingCardSectionProps = {
  section: SectionContent
}

export default function PricingCardSection({
  section,
}: PricingCardSectionProps) {
  // Find the content block with the pricing card data
  const pricingContent = section.sectionContent.find(
    (content) =>
      content.type === "text" && content.contentType === "pricing-cards"
  )

  if (!pricingContent) {
    console.error("No pricing content found", section)
    return null
  }

  return (
    <div className="w-full pricing-cards-container">
      <div className="w-full mt-8 mb-12">
        <h2 className="text-2xl font-bold mb-4">Pricing</h2>
        <p className="mb-6">Choose the plan that's right for you:</p>
        <PricingCardsContent content={pricingContent} />
      </div>
    </div>
  )
}
