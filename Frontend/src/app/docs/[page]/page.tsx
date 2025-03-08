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
import PricingCardSection from "@/components/docs/sections/pricing-card-section"
import { FooterNavigation } from "@/components/docs/footer-navigation"
import DocsAside from "@/components/sidebar/docs-aside"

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

  // Add more detailed logging
  console.log("Current page slug:", page)

  // Get page content from markdown files
  const content = await getPageContent(page)

  if (!content) {
    console.error("No page data found for slug:", page)
    return <div>Page content not found</div>
  }

  const previousPage = content.pageIndexing.previous
  const nextPage = content.pageIndexing.next

  // Filter out the first heading section (title) from the sections array
  const filteredSections = content.content.sections.filter((section, index) => {
    // Skip the first section if it's a heading section
    return !(index === 0 && section.type === "heading")
  })

  // Log the sections for debugging
  console.log(
    "Sections:",
    filteredSections.map((s) => s.type)
  )

  return (
    <div className="grid grid-cols-12 gap-8">
      <div
        className={cn(
          "animate-appear flex flex-col justify-between col-span-9",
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
