import { SectionContent } from "@/lib/types/docs"

import HeadingSection from "@/components/docs/sections/heading-section"
import ContentSection from "@/components/docs/sections/content-section"
import PricingCardSection from "@/components/docs/sections/pricing-card-section"
import Link from "next/link"
import { cn } from "@/lib/utils"

const sectionComponents = {
  heading: HeadingSection,
  content: ContentSection,
  pricing: PricingCardSection,
}

type CardSectionProps = {
  section: SectionContent
}

export default function CardSection({ section }: CardSectionProps) {
  const cardClass =
    "flex flex-col gap-4 rounded-lg bg-white p-4 border border-gray-200 hover:shadow-sm transition-shadow duration-300"

  const content = (
    <>
      {section.sections.map((section: SectionContent, index: number) => {
        const SectionComponent =
          sectionComponents[section.type as keyof typeof sectionComponents]
        return SectionComponent ? (
          <SectionComponent key={index} section={section} />
        ) : null
      })}
    </>
  )

  if ("slug" in section && section.slug) {
    return (
      <Link
        href={`/docs/${section.slug}`}
        className={cn(cardClass, "cursor-pointer")}
      >
        {content}
      </Link>
    )
  }

  return <div className={cardClass}>{content}</div>
}
