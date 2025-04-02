import { contentBlocks } from "@/lib/constants/docs/content-block"
import { sectionBlocks } from "@/lib/constants/docs/section-block"
import { pages } from "@/lib/constants/docs/pages"
import {
  PageContent,
  SectionContent,
  ContentBlock,
  SectionBlock,
  ContentType,
  BlockType,
  textContent,
  imageContent,
  videoContent,
  listContent,
  faqContent,
  iconContent,
} from "@/lib/types/docs"
import {
  getPageContentFromMarkdown,
  getSubpageContentFromMarkdown,
  getPageNavigation,
  getMenuItemsFromMarkdown,
} from "@/lib/utils/markdown-parser"

// Preprocess contentBlocks into a map for faster access by sectionId
const contentBlockMap = new Map<number, ContentBlock[]>()
contentBlocks.forEach((block) => {
  // Only consider blocks with a valid sectionId
  if (block.sectionId !== null) {
    // Initialize an array for the sectionId if it doesn't exist
    if (!contentBlockMap.has(block.sectionId)) {
      contentBlockMap.set(block.sectionId, [])
    }
    // Add the block to the corresponding sectionId array
    contentBlockMap.get(block.sectionId)!.push(block)
  }
})

// Preprocess sectionBlocks into a map for faster access by sectionId
const sectionBlockMap = new Map<number, SectionBlock[]>()
sectionBlocks.forEach((block) => {
  // Only consider blocks with a valid sectionId
  if (block.sectionId !== null) {
    // Initialize an array for the sectionId if it doesn't exist
    if (!sectionBlockMap.has(block.sectionId)) {
      sectionBlockMap.set(block.sectionId, [])
    }
    // Add the block to the corresponding sectionId array
    sectionBlockMap.get(block.sectionId)!.push(block)
  }
})

// Recursive function to build SectionContent from sectionId
export const buildSectionContent = (sectionId: number): SectionContent[] => {
  // Retrieve all sub-sections for the given sectionId
  const subSections = sectionBlockMap.get(sectionId) || []

  // Map each sub-section to a SectionContent object
  return subSections.map((subSection) => {
    // Retrieve all content blocks for the sub-section
    const sectionContent = contentBlockMap.get(subSection.id) || []

    // Sort content blocks by their position attribute
    sectionContent.sort((a, b) => a.position - b.position)

    // Return the SectionContent object with nested sections
    return {
      id: subSection.id,
      type: subSection.type,
      slug: subSection.slug,
      sectionContent,
      sections: buildSectionContent(subSection.id), // Recursively build nested sections
    }
  })
}

export type Indexing = {
  pageSlug: string | null
  pageTitle: string | null
  subpageSlug: string | null
  subpageTitle: string | null
}

export type PageIndexing = {
  previous: Indexing
  next: Indexing
}

// Function to get the content of a page or subpage by its slug
export const getPageContent = async (
  slug: string
): Promise<{
  content: PageContent
  pageIndexing: PageIndexing
  headers: ContentBlock[]
} | null> => {
  // First, try to get content as a page
  let content = await getPageContentFromMarkdown(slug)

  // If not found as a page, check if it's a subpage
  if (!content) {
    // Check all pages to find which one might contain this subpage
    for (const page of pages) {
      const subpageContent = await getSubpageContentFromMarkdown(
        page.slug,
        slug
      )
      if (subpageContent) {
        content = subpageContent
        break
      }
    }
  }

  // If still not found, return null
  if (!content) {
    return null
  }

  // Get navigation data
  const pageIndexing = getPageNavigation(slug)

  return {
    content: content.content,
    pageIndexing,
    headers: content.headers,
  }
}

export type MenuItem = {
  type: "link" | "dropdown-link" | "icon-link"
  title: string
  href: string
  slug: string
  items?: MenuItem[]
  category: string | null
  icon: string | null
}

export type MenuItemGroup = {
  header: string
  items: MenuItem[]
}

export const getMenuItems = (): MenuItemGroup[] => {
  return getMenuItemsFromMarkdown()
}

export interface SupabaseContent {
  page_id: number
  page_title: string
  page_slug: string
  category: string
  icon: string
  section_id: number
  section_type: string
  section_position: number
  content_block_id: number
  content_type: string
  content_subtype: string
  content_position: number
  content:
    | textContent
    | imageContent
    | videoContent
    | listContent
    | faqContent
    | iconContent
}

// Transform Supabase data to our internal format
export const transformSupabaseData = (
  pageData: SupabaseContent[]
): SectionContent[] => {
  // Group by section_id
  const sectionGroups = pageData.reduce(
    (groups: { [key: number]: SupabaseContent[] }, item) => {
      if (!groups[item.section_id]) {
        groups[item.section_id] = []
      }
      groups[item.section_id].push(item)
      return groups
    },
    {}
  )

  // Transform each section group
  const sections = Object.entries(sectionGroups)
    .map(([sectionId, items]): SectionContent | null => {
      // Get the section data
      const sectionData = items.find(
        (item) =>
          item.section_type === "block" || item.section_type === "content"
      )

      if (!sectionData) return null

      // Get content items for this section
      const contentItems = items.filter((item) => item.content)

      return {
        id: parseInt(sectionId),
        type: sectionData.section_type as BlockType,
        sectionContent: contentItems
          .map(
            (item): ContentBlock => ({
              id: item.content_block_id,
              type: item.content_type as
                | "text"
                | "list"
                | "image"
                | "video"
                | "FAQ"
                | "icon",
              contentType: item.content_subtype as ContentType,
              content: item.content,
              position: item.content_position,
              sectionId: item.section_id || null,
            })
          )
          .sort((a, b) => a.position - b.position),
        sections: [],
      }
    })
    .filter(Boolean) as SectionContent[]

  // Sort sections by position
  const result = [...sections].sort((a, b) => {
    const aPos =
      pageData.find((item) => item.section_id === a.id)?.section_position || 0
    const bPos =
      pageData.find((item) => item.section_id === b.id)?.section_position || 0
    return aPos - bPos
  })

  return result
}
