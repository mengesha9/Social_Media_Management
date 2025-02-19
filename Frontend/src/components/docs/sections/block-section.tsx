import { SectionContent } from "@/lib/types/docs"

import HeadingSection from "@/components/docs/sections/heading-section"
import ContentSection from "@/components/docs/sections/content-section"
import CardSection from "@/components/docs/sections/card-section"
import GridSection from "@/components/docs/sections/grid-section"
import PositiveMessageSection from "@/components/docs/sections/positive-message-section"
import InfoMessageSection from "@/components/docs/sections/info-message-section"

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
