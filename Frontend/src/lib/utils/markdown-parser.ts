import fs from "fs"
import path from "path"
import matter from "gray-matter"
import { remark } from "remark"
import remarkHtml from "remark-html"
import {
  ContentBlock,
  SectionContent,
  PageContent,
  ContentType,
} from "@/lib/types/docs"
import { Indexing } from "@/lib/utils/docs-transforms"
import { pages } from "@/lib/constants/docs/pages"
import {
  extractPricingCardsData,
  removePricingCardsDelimiters,
} from "./pricing-cards-parser"

// Add MenuItem interface at the top of the file
interface MenuItem {
  type: string
  title: string
  href: string
  slug: string
  category: string | null
  icon: string | null
  items?: MenuItem[]
}

// Helper function to generate consistent slugs
const generateSlug = (text: string): string => {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "") // Remove all non-word chars except spaces and hyphens
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
}

// Define the directory where markdown files are stored
const docsDirectory = path.join(process.cwd(), "src/content/docs")

// Get all page slugs
export function getAllPageSlugs() {
  const fileNames = fs.readdirSync(docsDirectory)
  return fileNames
    .filter((fileName) => !fileName.includes("/") && fileName.endsWith(".md"))
    .map((fileName) => ({
      slug: fileName.replace(/\.md$/, ""),
    }))
}

// Get all subpage slugs for a specific page
export function getAllSubpageSlugs(pageSlug: string) {
  const pageDirectory = path.join(docsDirectory, pageSlug)

  if (
    !fs.existsSync(pageDirectory) ||
    !fs.lstatSync(pageDirectory).isDirectory()
  ) {
    return []
  }

  const fileNames = fs.readdirSync(pageDirectory)
  return fileNames
    .filter((fileName) => fileName.endsWith(".md"))
    .map((fileName) => ({
      pageSlug,
      subpageSlug: fileName.replace(/\.md$/, ""),
    }))
}

// Parse markdown frontmatter and content
export async function parseMarkdownFile(filePath: string) {
  const fileContents = fs.readFileSync(filePath, "utf8")
  const { data, content } = matter(fileContents)

  // Process markdown content to HTML using properly typed remark-html
  const processedContent = await remark().use(remarkHtml).process(content)
  const contentHtml = processedContent.toString()

  return {
    frontmatter: data,
    content: contentHtml,
    rawContent: content,
  }
}

// Extract headers from markdown content
export function extractHeaders(content: string): ContentBlock[] {
  const headers: ContentBlock[] = []
  const headerRegex = /^(#{1,3})\s+(.+)$/gm
  let match
  let id = 1

  while ((match = headerRegex.exec(content)) !== null) {
    const level = match[1].length
    const text = match[2].trim()
    const slug = generateSlug(text)

    let contentType: ContentType
    switch (level) {
      case 1:
        contentType = "header-1"
        break
      case 2:
        contentType = "header-2"
        break
      case 3:
        contentType = "header-3"
        break
      default:
        contentType = "header-3"
    }

    headers.push({
      id,
      sectionId: id,
      type: "text",
      contentType,
      content: {
        format: "markdown",
        text,
        slug,
      },
      position: match.index,
    })

    id++
  }

  // Make sure we have a pricing header if there's a pricing section
  const hasPricingHeader = headers.some(
    (header) =>
      header.type === "text" &&
      "text" in header.content &&
      header.content.text === "Pricing"
  )

  const hasPricingSection = content.includes("<!-- PRICING_SECTION -->")

  if (hasPricingSection && !hasPricingHeader) {
    // Add a pricing header if it doesn't exist
    headers.push({
      id: id++,
      sectionId: id,
      type: "text",
      contentType: "header-2",
      content: {
        format: "markdown",
        text: "Pricing",
        slug: "pricing",
      },
      position: content.indexOf("## Pricing"),
    })
  }

  return headers
}

// Convert markdown content to section content structure
export async function markdownToSections(filePath: string): Promise<{
  content: PageContent
  headers: ContentBlock[]
}> {
  const { frontmatter, rawContent } = await parseMarkdownFile(filePath)
  const headers = extractHeaders(rawContent)

  // Extract pricing cards data if present
  const pricingCardsData = extractPricingCardsData(rawContent)

  // Create sections array
  const sections: SectionContent[] = []

  // Function to remove frontmatter block
  const removeFrontmatter = (content: string) => {
    return content.replace(/^---[\s\S]*?---\n/, "")
  }

  // If there's a title in frontmatter, add it as a heading section
  if (frontmatter.title) {
    const headingSection: SectionContent = {
      id: 0,
      type: "heading",
      sectionContent: [
        {
          id: 0,
          sectionId: 0,
          type: "text",
          contentType: "header-1",
          content: {
            format: "markdown",
            text: frontmatter.title,
            slug: generateSlug(frontmatter.title),
          },
          position: 0,
        },
      ],
      sections: [],
    }

    sections.push(headingSection)
  }

  // Create pricing section if pricing cards data exists
  let pricingSection: SectionContent | null = null

  if (pricingCardsData) {
    pricingSection = {
      id: 2,
      type: "pricing",
      sectionContent: [
        {
          id: 2,
          sectionId: 2,
          type: "text",
          contentType: "header-2",
          content: {
            format: "markdown",
            text: "Pricing",
            slug: "pricing",
          },
          position: rawContent.indexOf("## Pricing"),
        },
        {
          id: 3,
          sectionId: 2,
          type: "text" as const,
          contentType: "pricing-cards" as const,
          content: {
            format: "markdown",
            text: "",
            cards: pricingCardsData,
          },
          position: rawContent.indexOf("```pricing-cards"),
        },
      ],
      sections: [],
    }
  }

  // Find the position of the FAQ section
  const faqPosition = rawContent.indexOf("## Frequently Asked Questions")

  // Split content by horizontal rule markers (---) that are on their own line
  // We need to exclude the frontmatter markers
  const contentWithoutFrontmatter = removeFrontmatter(rawContent)

  // Split by horizontal rule markers (---) that are on their own line
  // The regex matches a line that contains only three dashes (with optional whitespace)
  const sectionParts = contentWithoutFrontmatter.split(/^\s*---\s*$/m)

  // Create main content section with proper header handling
  const createMainContentSection = (
    content: string,
    id: number
  ): SectionContent => {
    // Split content by headers to properly handle them
    const headerRegex = /^(#{1,3})\s+(.+)$/gm
    const contentParts = content.split(headerRegex)

    // Create content blocks for the section
    const sectionContent: ContentBlock[] = []
    let blockId = id * 100 // Use a multiplier to avoid ID conflicts

    // Check if the content starts with a header
    const startsWithHeader = headerRegex.test(content.trim().split("\n")[0])

    // If the content doesn't start with a header and there's content before the first header,
    // we need to handle it separately
    if (!startsWithHeader && contentParts[0].trim()) {
      sectionContent.push({
        id: blockId++,
        sectionId: id,
        type: "text",
        contentType: "paragraph",
        content: {
          format: "markdown",
          text: contentParts[0].trim(),
        },
        position: blockId,
      })
    }

    // Process each part of the content
    for (let i = 0; i < contentParts.length; i++) {
      const part = contentParts[i]

      if (i % 3 === 0 && part.trim() && i > 0) {
        // This is content before or between headers
        sectionContent.push({
          id: blockId++,
          sectionId: id,
          type: "text",
          contentType: "paragraph",
          content: {
            format: "markdown",
            text: part.trim(),
          },
          position: blockId,
        })
      } else if (i % 3 === 1 && part) {
        // This is a header level (##)
        const level = part.length
        const headerText = contentParts[i + 1].trim()
        const slug = generateSlug(headerText)

        let contentType: ContentType
        switch (level) {
          case 1:
            contentType = "header-1"
            break
          case 2:
            contentType = "header-2"
            break
          case 3:
            contentType = "header-3"
            break
          default:
            contentType = "header-3"
        }

        sectionContent.push({
          id: blockId++,
          sectionId: id,
          type: "text",
          contentType,
          content: {
            format: "markdown",
            text: headerText,
            slug,
          },
          position: blockId,
        })

        // Skip the next part as we've already processed it
        i++
      }
    }

    return {
      id,
      type: "content",
      sectionContent,
      sections: [],
    }
  }

  // Process each section part and create separate section blocks
  if (sectionParts.length > 1) {
    // If we have multiple sections divided by "---"
    let sectionId = 1

    // Process each section part
    for (let i = 0; i < sectionParts.length; i++) {
      const sectionContent = sectionParts[i].trim()

      // Skip empty sections
      if (!sectionContent) continue

      // Check if this section contains the pricing cards
      const hasPricingInSection = sectionContent.includes(
        "<!-- PRICING_SECTION -->"
      )

      // Check if this section contains the FAQ
      const hasFAQInSection = sectionContent.includes(
        "## Frequently Asked Questions"
      )

      if (hasPricingInSection && pricingSection) {
        // Add the pricing section with the current section ID
        pricingSection.id = sectionId++
        pricingSection.sectionContent[0].sectionId = pricingSection.id
        sections.push(pricingSection)
      } else if (hasFAQInSection) {
        // Extract FAQ questions and answers
        const faqItems = extractFAQItems(sectionContent)
        const currentSectionId = sectionId++

        // Create FAQ section
        const faqSection: SectionContent = {
          id: currentSectionId,
          type: "content",
          sectionContent: [
            {
              id: currentSectionId * 100, // Use a multiplier to avoid ID conflicts
              sectionId: currentSectionId,
              type: "text",
              contentType: "header-2",
              content: {
                format: "markdown",
                text: "Frequently Asked Questions",
                slug: "frequently-asked-questions",
              },
              position: sectionContent.indexOf("## Frequently Asked Questions"),
            },
            ...faqItems.map((item, index) => ({
              id: currentSectionId * 100 + index + 1,
              sectionId: currentSectionId,
              type: "FAQ" as const,
              contentType: "FAQ" as const,
              content: {
                question: item.question,
                answer: item.answer,
              },
              position:
                sectionContent.indexOf("## Frequently Asked Questions") +
                index +
                1,
            })),
          ],
          sections: [],
        }

        sections.push(faqSection)
      } else {
        // Create a regular content section
        const contentSection = createMainContentSection(
          removePricingCardsDelimiters(sectionContent),
          sectionId++
        )

        sections.push(contentSection)
      }
    }
  } else {
    // If there are no "---" separators, process as before
    if (faqPosition > -1 && pricingSection) {
      // If both FAQ and pricing sections exist, split the content
      const beforeFAQ = rawContent.substring(0, faqPosition)
      const afterFAQ = rawContent.substring(faqPosition)

      // Create main content section (before FAQ)
      const mainContentBeforeFAQ = createMainContentSection(
        removeFrontmatter(
          removePricingCardsDelimiters(
            beforeFAQ.replace(/<!-- PRICING_SECTION -->/, "")
          )
        ),
        1
      )

      // Extract FAQ questions and answers
      const faqItems = extractFAQItems(afterFAQ)

      // Create FAQ section
      const faqSection: SectionContent = {
        id: 3,
        type: "content",
        sectionContent: [
          {
            id: 3,
            sectionId: 3,
            type: "text",
            contentType: "header-2",
            content: {
              format: "markdown",
              text: "Frequently Asked Questions",
              slug: "frequently-asked-questions",
            },
            position: faqPosition,
          },
          ...faqItems.map((item, index) => ({
            id: 4 + index,
            sectionId: 3,
            type: "FAQ" as const,
            contentType: "FAQ" as const,
            content: {
              question: item.question,
              answer: item.answer,
            },
            position: faqPosition + index + 1,
          })),
        ],
        sections: [],
      }

      // Add sections in the correct order
      sections.push(mainContentBeforeFAQ)
      sections.push(pricingSection)
      sections.push(faqSection)
    } else if (faqPosition > -1) {
      // If only FAQ section exists, split the content
      const beforeFAQ = rawContent.substring(0, faqPosition)
      const afterFAQ = rawContent.substring(faqPosition)

      // Create main content section (before FAQ)
      const mainContentBeforeFAQ = createMainContentSection(
        removeFrontmatter(
          removePricingCardsDelimiters(
            beforeFAQ.replace(/<!-- PRICING_SECTION -->/, "")
          )
        ),
        1
      )

      // Extract FAQ questions and answers
      const faqItems = extractFAQItems(afterFAQ)

      // Create FAQ section
      const faqSection: SectionContent = {
        id: 3,
        type: "content",
        sectionContent: [
          {
            id: 3,
            sectionId: 3,
            type: "text",
            contentType: "header-2",
            content: {
              format: "markdown",
              text: "Frequently Asked Questions",
              slug: "frequently-asked-questions",
            },
            position: faqPosition,
          },
          ...faqItems.map((item, index) => ({
            id: 4 + index,
            sectionId: 3,
            type: "FAQ" as const,
            contentType: "FAQ" as const,
            content: {
              question: item.question,
              answer: item.answer,
            },
            position: faqPosition + index + 1,
          })),
        ],
        sections: [],
      }

      // Add sections in the correct order
      sections.push(mainContentBeforeFAQ)
      sections.push(faqSection)
    } else {
      // Create a main content section with pricing cards removed
      const mainSection = createMainContentSection(
        removeFrontmatter(
          removePricingCardsDelimiters(
            rawContent.replace(/<!-- PRICING_SECTION -->/, "")
          )
        ),
        1
      )

      sections.push(mainSection)
    }
  }

  // Function to extract FAQ items from markdown content
  function extractFAQItems(content: string) {
    const faqItems: { question: string; answer: string }[] = []

    // Remove the "## Frequently Asked Questions" header
    const faqContent = content
      .replace(/## Frequently Asked Questions.*?(\n|$)/, "")
      .trim()

    // Match questions and answers using regex
    // Looking for patterns like **Question?** Answer text
    const regex = /\*\*(.*?)\*\*\s*([\s\S]*?)(?=\*\*|$)/g
    let match

    while ((match = regex.exec(faqContent)) !== null) {
      const question = match[1].trim()
      const answer = match[2].trim()

      if (question && answer) {
        faqItems.push({
          question,
          answer,
        })
      }
    }

    return faqItems
  }

  return {
    content: {
      sections: sections,
    },
    headers,
  }
}

// Get page content by slug
export async function getPageContentFromMarkdown(slug: string) {
  const filePath = path.join(docsDirectory, `${slug}.md`)

  if (!fs.existsSync(filePath)) {
    return null
  }

  return await markdownToSections(filePath)
}

// Get subpage content
export async function getSubpageContentFromMarkdown(
  pageSlug: string,
  subpageSlug: string
) {
  const filePath = path.join(docsDirectory, pageSlug, `${subpageSlug}.md`)

  if (!fs.existsSync(filePath)) {
    return null
  }

  return await markdownToSections(filePath)
}

// Get navigation data for a page
export function getPageNavigation(currentSlug: string) {
  // Get ordered pages from the constants
  const orderedPages = pages.sort((a, b) => a.position - b.position)

  // Find the current page index in the ordered pages
  const currentIndex = orderedPages.findIndex(
    (page) => page.slug === currentSlug
  )

  if (currentIndex === -1) {
    // Check if it's a subpage
    for (const page of orderedPages) {
      const subpages = getAllSubpageSlugs(page.slug)
      const subpageIndex = subpages.findIndex(
        (subpage) => subpage.subpageSlug === currentSlug
      )

      if (subpageIndex !== -1) {
        // Get page title from frontmatter
        const pageFilePath = path.join(docsDirectory, `${page.slug}.md`)
        const pageFileContents = fs.readFileSync(pageFilePath, "utf8")
        const pageData = matter(pageFileContents).data
        const pageTitle = pageData.title || page.slug

        let previous: Indexing = {
          pageSlug: page.slug,
          subpageSlug: null,
          pageTitle: pageTitle,
          subpageTitle: null,
        }

        if (subpageIndex > 0) {
          const prevSubpageSlug = subpages[subpageIndex - 1].subpageSlug
          const prevSubpageFilePath = path.join(
            docsDirectory,
            page.slug,
            `${prevSubpageSlug}.md`
          )
          const prevSubpageFileContents = fs.readFileSync(
            prevSubpageFilePath,
            "utf8"
          )
          const prevSubpageData = matter(prevSubpageFileContents).data
          const prevSubpageTitle = prevSubpageData.title || prevSubpageSlug

          previous = {
            pageSlug: page.slug,
            subpageSlug: prevSubpageSlug,
            pageTitle: pageTitle,
            subpageTitle: prevSubpageTitle,
          }
        }

        let next: Indexing = {
          pageSlug: null,
          subpageSlug: null,
          pageTitle: null,
          subpageTitle: null,
        }

        if (subpageIndex < subpages.length - 1) {
          const nextSubpageSlug = subpages[subpageIndex + 1].subpageSlug
          const nextSubpageFilePath = path.join(
            docsDirectory,
            page.slug,
            `${nextSubpageSlug}.md`
          )
          const nextSubpageFileContents = fs.readFileSync(
            nextSubpageFilePath,
            "utf8"
          )
          const nextSubpageData = matter(nextSubpageFileContents).data
          const nextSubpageTitle = nextSubpageData.title || nextSubpageSlug

          next = {
            pageSlug: page.slug,
            subpageSlug: nextSubpageSlug,
            pageTitle: pageTitle,
            subpageTitle: nextSubpageTitle,
          }
        }

        return { previous, next }
      }
    }

    return {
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
  }

  // It's a main page
  let previous: Indexing = {
    pageSlug: null,
    subpageSlug: null,
    pageTitle: null,
    subpageTitle: null,
  }

  if (currentIndex > 0) {
    const prevPage = orderedPages[currentIndex - 1]
    const prevPageSlug = prevPage.slug
    const prevPageTitle = prevPage.title

    previous = {
      pageSlug: prevPageSlug,
      subpageSlug: null,
      pageTitle: prevPageTitle,
      subpageTitle: null,
    }
  }

  const subpages = getAllSubpageSlugs(currentSlug)
  let next: Indexing = {
    pageSlug: null,
    subpageSlug: null,
    pageTitle: null,
    subpageTitle: null,
  }

  if (subpages.length > 0) {
    const nextSubpageSlug = subpages[0].subpageSlug
    const nextSubpageFilePath = path.join(
      docsDirectory,
      currentSlug,
      `${nextSubpageSlug}.md`
    )
    const nextSubpageFileContents = fs.readFileSync(nextSubpageFilePath, "utf8")
    const nextSubpageData = matter(nextSubpageFileContents).data
    const nextSubpageTitle = nextSubpageData.title || nextSubpageSlug

    const currentPage = orderedPages[currentIndex]
    const currentPageTitle = currentPage.title

    next = {
      pageSlug: currentSlug,
      subpageSlug: nextSubpageSlug,
      pageTitle: currentPageTitle,
      subpageTitle: nextSubpageTitle,
    }
  } else if (currentIndex < orderedPages.length - 1) {
    const nextPage = orderedPages[currentIndex + 1]
    const nextPageSlug = nextPage.slug
    const nextPageTitle = nextPage.title

    next = {
      pageSlug: nextPageSlug,
      subpageSlug: null,
      pageTitle: nextPageTitle,
      subpageTitle: null,
    }
  }

  return { previous, next }
}

// Get menu items for sidebar navigation
export function getMenuItemsFromMarkdown() {
  const allPages = getAllPageSlugs()
  const menuItems = []

  // Group pages by category (using directory structure)
  const categories = new Map()

  for (const page of allPages) {
    const filePath = path.join(docsDirectory, `${page.slug}.md`)
    const fileContents = fs.readFileSync(filePath, "utf8")
    const { data } = matter(fileContents)

    const category = data.category || "Uncategorized"

    if (!categories.has(category)) {
      categories.set(category, [])
    }

    const subpages = getAllSubpageSlugs(page.slug).map((subpage) => ({
      type: "link",
      title: subpage.subpageSlug,
      href: `/docs/${page.slug}/${subpage.subpageSlug}`,
      slug: subpage.subpageSlug,
      category: null,
      icon: null,
    }))

    categories.get(category).push({
      type: subpages.length > 0 ? "dropdown-link" : "link",
      title: data.title || page.slug,
      href: `/docs/${page.slug}`,
      slug: page.slug,
      items: subpages,
      category,
      icon: data.icon || null,
    })
  }

  // Define the order of categories
  const categoryOrder = ["Getting Started", "Core Features", "Support"]

  // Convert map to array of menu item groups with specific order
  for (const categoryName of categoryOrder) {
    if (categories.has(categoryName)) {
      // Sort items within each category alphabetically by title
      const items = categories.get(categoryName)

      // Special case for "Getting Started" - put "Getting Started" and "What is Squib" at the top
      if (categoryName === "Getting Started") {
        // Sort to prioritize specific pages
        items.sort((a: MenuItem, b: MenuItem) => {
          if (a.title === "Getting Started") return -1
          if (b.title === "Getting Started") return 1
          if (a.title === "What is Squib") return -1
          if (b.title === "What is Squib") return 1
          return a.title.localeCompare(b.title)
        })
      } else if (categoryName === "Core Features") {
        // Sort features in the specified order
        const featureOrder = [
          "Analytics",
          "Competitor Intelligence",
          "Lead Generation",
          "Mirror Competitors",
          "Post Approval",
          "AI Agents",
          "Templates",
        ]

        items.sort((a: MenuItem, b: MenuItem) => {
          const indexA = featureOrder.indexOf(a.title)
          const indexB = featureOrder.indexOf(b.title)

          // If both items are in the feature order list, sort by that order
          if (indexA !== -1 && indexB !== -1) {
            return indexA - indexB
          }

          // If only one item is in the list, prioritize it
          if (indexA !== -1) return -1
          if (indexB !== -1) return 1

          // Otherwise sort alphabetically
          return a.title.localeCompare(b.title)
        })
      } else {
        // For other categories, sort alphabetically
        items.sort((a: MenuItem, b: MenuItem) => a.title.localeCompare(b.title))
      }

      menuItems.push({
        header: categoryName,
        items,
      })

      // Remove the category from the map to avoid duplicates
      categories.delete(categoryName)
    }
  }

  // Add any remaining categories that weren't in the predefined order
  for (const [category, items] of categories.entries()) {
    items.sort((a: MenuItem, b: MenuItem) => a.title.localeCompare(b.title))
    menuItems.push({
      header: category,
      items,
    })
  }

  return menuItems
}
