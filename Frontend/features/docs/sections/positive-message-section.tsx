import { SectionContent } from "@/types/docs"

import { CheckIcon } from "@heroicons/react/24/solid"

import ParagraphContent from "@/features/docs/contents/paragraph-content"

type PositiveMessageSectionProps = {
  section: SectionContent
}

export default function PositiveMessageSection({
  section,
}: PositiveMessageSectionProps) {
  return (
    <div className="flex flex-row items-center gap-1 rounded-md border border-green-600/20 bg-green-600/10 px-2 py-3">
      <div className="flex h-6 w-6 items-center justify-center">
        <CheckIcon className="h-5 w-5 text-green-500" />
      </div>
      <div className="flex flex-col gap-1">
        {section.sectionContent.map((content) => {
          const { contentType, content: contentData } = content

          // Add null check
          if (!contentData) return null

          if ("text" in contentData && contentType === "paragraph") {
            return (
              <ParagraphContent
                key={content.id}
                type={contentType}
                data={contentData}
                className="text-green-600"
              />
            )
          }

          return null
        })}
      </div>
    </div>
  )
}
