import { SectionContent } from "@/lib/types/docs"

import { CheckIcon } from "@heroicons/react/24/solid"

import ParagraphContent from "@/components/docs/contents/paragraph-content"

type PositiveMessageSectionProps = {
  section: SectionContent
}

export default function PositiveMessageSection({
  section,
}: PositiveMessageSectionProps) {
  return (
    <div className="flex flex-row items-center gap-1 border border-green-600/20 rounded-md px-2 py-3 bg-green-600/10">
      <div className="flex items-center justify-center w-6 h-6">
        <CheckIcon className="w-5 h-5 text-green-500" />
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
