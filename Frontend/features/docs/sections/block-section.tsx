import { SectionContent } from "@/types/docs"

import HeadingSection from "@/features/docs/sections/heading-section"
import CardSection from "@/features/docs/sections/card-section"
import GridSection from "@/features/docs/sections/grid-section"
import PositiveMessageSection from "@/features/docs/sections/positive-message-section"
import InfoMessageSection from "@/features/docs/sections/info-message-section"
import ContentSection from "@/features/docs/sections/content-section"

const sectionComponents = {
  heading: HeadingSection,
  content: ContentSection,
  card: CardSection,
  grid: GridSection,
  "positive-message": PositiveMessageSection,
  "info-message": InfoMessageSection,
}

type BlockSectionProps = {
  section: SectionContent
}

export default function BlockSection({ section }: BlockSectionProps) {
  return (
    <div className="flex flex-col gap-7">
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
