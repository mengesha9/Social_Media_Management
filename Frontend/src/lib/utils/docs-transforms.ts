import { contentBlocks } from "@/lib/constants/docs/content-block"
import { sectionBlocks } from "@/lib/constants/docs/section-block"
import { pages } from "@/lib/constants/docs/pages"
import { subpages } from "@/lib/constants/docs/sub-pages"
import {
  PageContent,
  SectionContent,
  ContentBlock,
  SectionBlock,
  ContentType,
  BlockType,
} from "@/lib/types/docs"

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
const buildSectionContent = (sectionId: number): SectionContent[] => {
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
export const getPageContent = (
  slug: string
): {
  content: PageContent
  pageIndexing: PageIndexing
  headers: ContentBlock[]
} => {
  // Initialize previous and next page variables
  const pageIndexing: PageIndexing = {
    previous: {
      pageSlug: null,
      subpageSlug: null,
      pageTitle: null,
      subpageTitle: null,
    },
    next: {
      pageSlug: null,
      subpageSlug: null,
      pageTitle: null,
      subpageTitle: null,
    },
  }

  // Determine if the slug corresponds to a page or subpage and get its id
  const { id, isPage, index } = pages.reduce(
    (acc: { id: number | null; isPage: boolean; index: number }, page, idx) => {
      if (page.slug === slug) {
        acc.id = page.id
        acc.isPage = true
        acc.index = idx
      }
      return acc
    },
    subpages.reduce(
      (
        acc: { id: number | null; isPage: boolean; index: number },
        subpage,
        idx
      ) => {
        if (subpage.slug === slug) {
          acc.id = subpage.id
          acc.index = idx
        }
        return acc
      },
      { id: null, isPage: false, index: -1 }
    )
  )

  // Store previous and next page information
  if (isPage) {
    const currentPage = pages[index]
    const subpagesOfCurrent = subpages.filter(
      (subpage) => subpage.pageId === currentPage.id
    )

    if (index > 0) {
      const prevPage = pages[index - 1]
      pageIndexing.previous = {
        pageSlug: prevPage.slug,
        subpageSlug: null,
        pageTitle: prevPage.title,
        subpageTitle: null,
      }
    }

    if (subpagesOfCurrent.length > 0) {
      const firstSubpage = subpagesOfCurrent[0]
      pageIndexing.next = {
        pageSlug: currentPage.slug,
        subpageSlug: firstSubpage.slug,
        pageTitle: currentPage.title,
        subpageTitle: firstSubpage.title,
      }
    } else if (index < pages.length - 1) {
      const nextPage = pages[index + 1]
      pageIndexing.next = {
        pageSlug: nextPage.slug,
        subpageSlug: null,
        pageTitle: nextPage.title,
        subpageTitle: null,
      }
    }
  } else {
    const parentPage = pages.find((page) => page.id === subpages[index].pageId)
    const subpagesOfParent = subpages.filter(
      (subpage) => subpage.pageId === parentPage?.id
    )
    const subpageIndex = subpagesOfParent.findIndex(
      (subpage) => subpage.id === id
    )

    if (subpageIndex > 0) {
      const prevSubpage = subpagesOfParent[subpageIndex - 1]
      pageIndexing.previous = {
        pageSlug: parentPage?.slug || null,
        subpageSlug: prevSubpage.slug,
        pageTitle: parentPage?.title || null,
        subpageTitle: prevSubpage.title,
      }
    } else if (parentPage) {
      const prevPage = pages.find((page) => page.id === parentPage.id - 1)
      if (prevPage) {
        pageIndexing.previous = {
          pageSlug: prevPage.slug,
          subpageSlug: null,
          pageTitle: prevPage.title,
          subpageTitle: null,
        }
      }
    }

    if (subpageIndex < subpagesOfParent.length - 1) {
      const nextSubpage = subpagesOfParent[subpageIndex + 1]
      pageIndexing.next = {
        pageSlug: parentPage?.slug || null,
        subpageSlug: nextSubpage.slug,
        pageTitle: parentPage?.title || null,
        subpageTitle: nextSubpage.title,
      }
    } else if (parentPage) {
      const nextPage = pages.find((page) => page.id === parentPage.id + 1)
      if (nextPage) {
        pageIndexing.next = {
          pageSlug: nextPage.slug,
          subpageSlug: null,
          pageTitle: nextPage.title,
          subpageTitle: null,
        }
      }
    }
  }

  const sectionIds = sectionBlocks.filter((block) =>
    isPage ? block.pageId === id : block.subpageId === id
  )

  // Collect all header content blocks
  const headers: ContentBlock[] = []
  contentBlocks.forEach((block) => {
    if (
      block.sectionId !== null &&
      (block.contentType === "header-1" ||
        block.contentType === "header-2" ||
        block.contentType === "header-3") &&
      sectionIds.some((section) => section.id === block.sectionId)
    ) {
      headers.push(block)
    }
  })

  // Filter section blocks that belong to the identified page or subpage
  const sections = sectionBlocks.filter(
    (block) =>
      (isPage ? block.pageId === id : block.subpageId === id) &&
      block.sectionId === null // Only top-level sections
  )

  // Construct the PageContent object with all its sections
  const content: PageContent = {
    sections: sections.map((section) => {
      const sectionContent = contentBlockMap.get(section.id) || []
      // Sort content blocks by their position attribute
      sectionContent.sort((a, b) => a.position - b.position)
      return {
        id: section.id,
        type: section.type,
        slug: section.slug,
        sectionContent,
        sections: buildSectionContent(section.id), // Build nested sections
      }
    }),
  }

  return { content, pageIndexing, headers } // Return the constructed PageContent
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
  const menuItemsMap = new Map<string, MenuItemGroup>()

  pages.forEach((page) => {
    const category = page.category || ""
    if (!menuItemsMap.has(category)) {
      menuItemsMap.set(category, { header: category, items: [] })
    }
    menuItemsMap.get(category)!.items.push({
      type: page.icon ? "icon-link" : "link",
      title: page.title,
      href: `/docs/${page.slug}`,
      slug: page.slug,
      items: [],
      category: category,
      icon: page.icon,
    })
  })

  subpages.forEach((subpage) => {
    const parentPage = pages.find((page) => page.id === subpage.pageId)
    if (parentPage) {
      const category = parentPage.category || ""
      const menuItemGroup = menuItemsMap.get(category)
      const menuItem = menuItemGroup?.items.find(
        (item) => item.slug === parentPage.slug
      )
      if (menuItem) {
        menuItem.type = "dropdown-link"
        menuItem.items?.push({
          type: "link",
          title: subpage.title,
          href: `/docs/${parentPage.slug}/${subpage.slug}`,
          slug: subpage.slug,
          category: "", // Subpages do not have a category
          icon: null,
        })
      }
    }
  })

  return Array.from(menuItemsMap.values())
}

interface SupabaseContent {
  page_id: number
  page_title: string
  page_slug: string
  category: string
  icon: string
  section_id: number
  section_type: string
  section_position: number
  content_type: string
  content_subtype: string
  content: any
  content_position: number
}

// Add this new function
export const transformSupabaseData = (
  pageData: SupabaseContent[]
): SectionContent[] => {
  return pageData
    .reduce((acc: SectionContent[], item) => {
      // Find existing section or create new one
      let section = acc.find((s) => s.type === item.section_type)

      if (!section) {
        section = {
          id: item.section_id,
          type: item.section_type as BlockType,
          sectionContent: [],
          sections: [],
        }
        acc.push(section)
      }

      // Add content to sectionContent array
      section.sectionContent.push({
        id: item.content_block_id,
        type: item.content_type as BlockType,
        contentType: item.content_subtype as ContentType,
        content: item.content,
        position: item.content_position,
      })

      return acc
    }, [])
    .sort((a, b) => {
      // Sort by section position
      const aPos =
        pageData.find((item) => item.section_type === a.type)
          ?.section_position || 0
      const bPos =
        pageData.find((item) => item.section_type === b.type)
          ?.section_position || 0
      return aPos - bPos
    })
}
