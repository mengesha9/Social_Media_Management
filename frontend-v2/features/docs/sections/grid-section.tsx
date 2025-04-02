import { SectionContent } from "@/types/docs"

import CardSection from "@/features/docs/sections/card-section"

const sectionComponents = {
  card: CardSection,
}

type GridSectionProps = {
  section: SectionContent
}

export default function GridSection({ section }: GridSectionProps) {
  return (
    <div className="grid grid-cols-2 gap-4">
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
