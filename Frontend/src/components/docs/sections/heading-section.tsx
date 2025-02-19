import { SectionContent, ContentBlock } from "@/lib/types/docs"

import HeaderContent from "@/components/docs/contents/header-content"
import ParagraphContent from "@/components/docs/contents/paragraph-content"

type HeadingSectionProps = {
  section: SectionContent
}

export default function HeadingSection({ section }: HeadingSectionProps) {
  return (
    <div className="flex flex-col gap-2">
      {section.sectionContent.map((content: ContentBlock, index: number) => {
        const { contentType, content: contentData } = content
        if ("text" in contentData) {
          switch (contentType) {
            case "header-1":
            case "header-2":
            case "header-3":
            case "header-4":
              return (
                <HeaderContent
                  key={index}
                  type={contentType}
                  data={contentData}
                />
              )
            case "paragraph":
            case "subtitle":
              return (
                <ParagraphContent
                  key={index}
                  type={contentType}
                  data={contentData}
                />
              )
            default:
              return null
          }
        }
        return null
      })}
    </div>
  )
}
