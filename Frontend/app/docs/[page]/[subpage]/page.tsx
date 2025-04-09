import { cn } from "@/utils/ui/utils"
import { getPageContent } from "@/utils/docs/docs-transforms"
import { SectionContent } from "@/types/docs"

import HeadingSection from "@/features/docs/sections/heading-section"
import ContentSection from "@/features/docs/sections/content-section"
import CardSection from "@/features/docs/sections/card-section"
import BlockSection from "@/features/docs/sections/block-section"
import GridSection from "@/features/docs/sections/grid-section"
import PositiveMessageSection from "@/features/docs/sections/positive-message-section"
import InfoMessageSection from "@/features/docs/sections/info-message-section"
import { FooterNavigation } from "@/features/docs/footer-navigation"
import DocsAside from "@/features/sidebar/docs-aside"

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

  // Get content from markdown files
  const content = await getPageContent(subpage)

  if (!content) {
    return <div>Page not found</div>
  }

  const previousPage = content.pageIndexing.previous
  const nextPage = content.pageIndexing.next
  return (
    <div className="grid grid-cols-12 gap-8">
      <div
        className={cn(
          "animate-appear col-span-9 flex flex-col justify-between",
          {
            "gap-16": content.content.sections.length > 1,
            "gap-10": content.content.sections.length === 1,
          }
        )}
      >
        <div className="flex flex-col gap-10">
          {content.content.sections.map(
            (section: SectionContent, index: number) => {
              const SectionComponent =
                sectionComponents[
                  section.type as keyof typeof sectionComponents
                ]
              return SectionComponent ? (
                <SectionComponent key={index} section={section} />
              ) : null
            }
          )}
        </div>
        <FooterNavigation previousPage={previousPage} nextPage={nextPage} />
      </div>
      <div className="col-span-3">
        <div className="sticky top-32">
          <DocsAside headers={content.headers} />
        </div>
      </div>
    </div>
  )
}
