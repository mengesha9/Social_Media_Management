import { ContentBlock, contentBlocks } from "./docs/content-block"
import { pages } from "./docs/pages"
import { SectionBlock, sectionBlocks } from "./docs/section-block"
import { subpages } from "./docs/sub-pages"

type SectionContent = {
  id: number
  type: "header" | "card" | "header-2" | "header-3"
  sectionContent: ContentBlock[]
  sections: SectionContent[]
}

type PageContent = {
  sections: SectionContent[]
}

const buildSectionContent = (sectionId: number): SectionContent[] => {
  const subSections = sectionBlocks.filter(
    (block) => block.sectionId === sectionId
  )

  return subSections.map((subSection) => {
    const sectionContent = contentBlocks.filter(
      (block) => block.sectionId === subSection.id
    )

    return {
      id: subSection.id,
      type: subSection.type,
      sectionContent,
      sections: buildSectionContent(subSection.id),
    }
  })
}

export const getPageContent = (slug: string) => {
  const page = pages.find((page) => page.slug === slug)

  let sections: SectionBlock[] = []

  if (page) {
    const pageId = page.id

    sections = sectionBlocks.filter(
      (block) => block.pageId === pageId && block.sectionId === null
    )
  } else if (!page) {
    const subpage = subpages.find((subpage) => subpage.slug === slug)

    sections = sectionBlocks.filter(
      (block) => block.subpageId === subpage?.id && block.sectionId === null
    )
  }

  const content: PageContent = {
    sections: sections.map((section) => {
      const sectionContent = contentBlocks.filter(
        (block) => block.sectionId === section.id
      )

      return {
        id: section.id,
        type: section.type,
        sectionContent,
        sections: buildSectionContent(section.id),
      }
    }),
  }

  return content
}
