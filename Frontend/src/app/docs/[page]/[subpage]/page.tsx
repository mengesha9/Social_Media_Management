import { cn } from "@/lib/utils"
import { getPageContent } from "@/lib/utils/docs-transforms"
import { SectionContent } from "@/lib/types/docs"

import HeadingSection from "@/components/docs/sections/heading-section"
import ContentSection from "@/components/docs/sections/content-section"
import CardSection from "@/components/docs/sections/card-section"
import BlockSection from "@/components/docs/sections/block-section"
import GridSection from "@/components/docs/sections/grid-section"
import PositiveMessageSection from "@/components/docs/sections/positive-message-section"
import InfoMessageSection from "@/components/docs/sections/info-message-section"
import { FooterNavigation } from "@/components/docs/footer-navigation"
import DocsAside from "@/components/sidebar/docs-aside"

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

  console.log("Content: ", content)

  return (
    <div className="grid grid-cols-12 gap-8">
      <div
        className={cn(
          "animate-appear flex flex-col justify-between col-span-9",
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
