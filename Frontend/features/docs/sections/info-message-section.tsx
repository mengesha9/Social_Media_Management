import { SectionContent } from "@/types/docs"

import { InformationCircleIcon } from "@heroicons/react/24/outline"

import ParagraphContent from "@/features/docs/contents/paragraph-content"

type InfoMessageSectionProps = {
  section: SectionContent
}

export default function InfoMessageSection({
  section,
}: InfoMessageSectionProps) {
  return (
    <div className="flex flex-row items-start gap-2 rounded-md border border-blue-400/20 bg-blue-400/10 px-4 py-3">
      <div className="flex h-6 w-6 items-center justify-center">
        <InformationCircleIcon className="h-5 w-5 text-blue-500" />
      </div>
      <div className="flex flex-col gap-1">
        {section.sectionContent.map((content) => {
          const { contentType, content: contentData } = content

          if ("text" in contentData && contentType === "paragraph") {
            return (
              <ParagraphContent
                key={content.id}
                type={contentType}
                data={contentData}
                className="text-blue-600"
              />
            )
          }

          return null
        })}
      </div>
    </div>
  )
}
