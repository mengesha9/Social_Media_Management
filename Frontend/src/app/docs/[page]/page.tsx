import { cn } from "@/lib/utils"
import {
  getPageContent,
  transformSupabaseData,
} from "@/lib/utils/docs-transforms"
import { SectionContent } from "@/lib/types/docs"
import { supabase } from "@/lib/supabase/client"

import HeadingSection from "@/components/docs/sections/heading-section"
import ContentSection from "@/components/docs/sections/content-section"
import CardSection from "@/components/docs/sections/card-section"
import BlockSection from "@/components/docs/sections/block-section"
import GridSection from "@/components/docs/sections/grid-section"
import PositiveMessageSection from "@/components/docs/sections/positive-message-section"
import InfoMessageSection from "@/components/docs/sections/info-message-section"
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
}

export default async function DocPage({ params }: DocPageProps) {
  const slug = await params
  const page = slug.page

  // Fetch page data from Supabase
  const { data: pageData, error: pageError } = await supabase
    .from("page_content")
    .select("*")
    .eq("page_slug", page)
    .order("section_position", { ascending: true })
    .order("content_position", { ascending: true })

  if (pageError) {
    console.error("Error fetching page:", pageError)
    return <div>Error loading page</div>
  }

  console.log("Supabase Page Data:", pageData)
  console.log(typeof pageData)
  // Transform Supabase data into sections
  const sections = transformSupabaseData(pageData || [])

  // Get navigation data from static content for now
  const content = getPageContent(page)
  if (!content) {
    return <div>Page not found</div>
  }

  const previousPage = content.pageIndexing.previous
  const nextPage = content.pageIndexing.next

  return (
    <div className="grid grid-cols-12 gap-8">
      <div
        className={cn(
          "animate-appear flex flex-col justify-between col-span-9",
          {
            "gap-16": sections.length > 1,
            "gap-10": sections.length === 1,
          }
        )}
      >
        <div className="flex flex-col gap-10">
          {sections.map((section: SectionContent, index: number) => {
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
