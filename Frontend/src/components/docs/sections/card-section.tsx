import { SectionContent } from "@/lib/types/docs"

import HeadingSection from "@/components/docs/sections/heading-section"
import ContentSection from "@/components/docs/sections/content-section"

const sectionComponents = {
  heading: HeadingSection,
  content: ContentSection,
}

type CardSectionProps = {
  section: SectionContent
}

export default function CardSection({ section }: CardSectionProps) {
  return (
    <div className="flex flex-col gap-4 rounded-lg bg-white p-4 border border-gray-200">
      {section.sections.map((section: SectionContent, index: number) => {
        const SectionComponent =
          sectionComponents[section.type as keyof typeof sectionComponents]
        return SectionComponent ? (
          <SectionComponent key={index} section={section} />
        ) : null
      })}
    </div>
  )
}
