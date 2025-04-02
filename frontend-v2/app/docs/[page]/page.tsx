import { cn } from "@/utils/ui/utils"
import { getPageContent } from "@/utils/docs/docs-transforms"
import { SectionContent } from "@/types/docs"

import HeadingSection from "@/features/docs/sections/heading-section"
import CardSection from "@/features/docs/sections/card-section"
import BlockSection from "@/features/docs/sections/block-section"
import GridSection from "@/features/docs/sections/grid-section"
import PositiveMessageSection from "@/features/docs/sections/positive-message-section"
import InfoMessageSection from "@/features/docs/sections/info-message-section"
import PricingCardSection from "@/features/docs/sections/pricing-card-section"
import { FooterNavigation } from "@/features/docs/footer-navigation"
import DocsAside from "@/features/sidebar/docs-aside"
import ContentSection from "@/features/docs/sections/content-section"

interface DocPageProps {
  params: Promise<{ page: string }>
}

const sectionComponents = {
  heading: HeadingSection,
  content: ContentSection,
  card: CardSection,
  block: BlockSection,
  grid: GridSection,
  "positive-message": PositiveMessageSection,
  "info-message": InfoMessageSection,
  pricing: PricingCardSection,
}

export default async function DocPage({ params }: DocPageProps) {
  const slug = await params
  const page = slug.page

  // Get page content from markdown files
  const content = await getPageContent(page)

  if (!content) {
    console.error("No page data found for slug:", page)
    return <div>Page content not found</div>
  }

  const previousPage = content.pageIndexing.previous
  const nextPage = content.pageIndexing.next

  // Filter out the first heading section (title) from the sections array
  const filteredSections = content.content.sections.filter(
    (section: SectionContent, index: number) => {
      // Skip the first section if it's a heading section
      return !(index === 0 && section.type === "heading")
    }
  )

  return (
    <div className="grid grid-cols-12 gap-8">
      <div
        className={cn(
          "animate-appear col-span-9 flex flex-col justify-between",
          {
            "gap-16": filteredSections.length > 1,
            "gap-10": filteredSections.length === 1,
          }
        )}
      >
        <div className="flex flex-col gap-10">
          {filteredSections.map((section: SectionContent, index: number) => {
            const SectionComponent =
              sectionComponents[section.type as keyof typeof sectionComponents]
            return SectionComponent ? (
              <SectionComponent key={index} section={section} />
            ) : null
          })}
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
