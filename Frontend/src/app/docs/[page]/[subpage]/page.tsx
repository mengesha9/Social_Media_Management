import { getPageContent } from "@/lib/utils/docs-transforms"
import { SectionContent } from "@/lib/types/docs"

import HeadingSection from "@/components/docs/sections/heading-section"
import ContentSection from "@/components/docs/sections/content-section"
import CardSection from "@/components/docs/sections/card-section"
import BlockSection from "@/components/docs/sections/block-section"
import GridSection from "@/components/docs/sections/grid-section"
import PositiveMessageSection from "@/components/docs/sections/positive-message-section"
import InfoMessageSection from "@/components/docs/sections/info-message-section"

interface DocSubPageProps {
  params: Promise<{ page: string; subpage: string }>
}

const sectionComponents = {
  heading: HeadingSection,
  content: ContentSection,
  card: CardSection,
  block: BlockSection,
  grid: GridSection,
  "positive-message": PositiveMessageSection,
  "info-message": InfoMessageSection,
}

export default async function DocSubPage({ params }: DocSubPageProps) {
  const slug = await params
  const subpage = slug.subpage

  const content = getPageContent(subpage)

  if (!content) {
    return <div>Page not found</div>
  }

  console.log("Content: ", content)

  return (
    <div className="animate-appear flex flex-col justify-between">
      <div className="flex flex-col gap-8">
        {content.sections.map((section: SectionContent, index: number) => {
          const SectionComponent =
            sectionComponents[section.type as keyof typeof sectionComponents]
          return SectionComponent ? (
            <SectionComponent key={index} section={section} />
          ) : null
        })}
      </div>
    </div>
  )
}
