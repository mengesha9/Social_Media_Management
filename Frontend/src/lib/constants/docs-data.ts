import { ContentBlock, contentBlocks } from "./docs/content-block"
import { SectionBlock, sectionBlocks } from "./docs/section-block"
import { pages } from "./docs/pages"
import { subpages } from "./docs/sub-pages"

export type SectionContent = {
  id: number
  type: "header" | "header-2" | "header-3" | "card"
  sectionContent: ContentBlock[]
  sections: SectionContent[]
}

export type PageContent = {
  sections: SectionContent[]
}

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

    // Return the SectionContent object with nested sections
    return {
      id: subSection.id,
      type: subSection.type,
      sectionContent,
      sections: buildSectionContent(subSection.id), // Recursively build nested sections
    }
  })
}

// Function to get the content of a page or subpage by its slug
export const getPageContent = (slug: string): PageContent => {
  // Determine if the slug corresponds to a page or subpage and get its id
  const { id, isPage } = pages.reduce(
    (acc: { id: number | null; isPage: boolean }, page) => {
      if (page.slug === slug) {
        acc.id = page.id
        acc.isPage = true
      }
      return acc
    },
    subpages.reduce(
      (acc: { id: number | null; isPage: boolean }, subpage) => {
        if (subpage.slug === slug) {
          acc.id = subpage.id
        }
        return acc
      },
      { id: null, isPage: false }
    )
  )

  // Filter section blocks that belong to the identified page or subpage
  const sections = sectionBlocks.filter(
    (block) =>
      (isPage ? block.pageId === id : block.subpageId === id) &&
      block.sectionId === null // Only top-level sections
  )

  // Construct the PageContent object with all its sections
  const content: PageContent = {
    sections: sections.map((section) => ({
      id: section.id,
      type: section.type,
      sectionContent: contentBlockMap.get(section.id) || [],
      sections: buildSectionContent(section.id), // Build nested sections
    })),
  }

  return content // Return the constructed PageContent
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
