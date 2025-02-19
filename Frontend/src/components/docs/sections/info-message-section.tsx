import { SectionContent } from "@/lib/types/docs"

import { InformationCircleIcon } from "@heroicons/react/24/outline"

import ParagraphContent from "@/components/docs/contents/paragraph-content"

type InfoMessageSectionProps = {
  section: SectionContent
}

export default function InfoMessageSection({
  section,
}: InfoMessageSectionProps) {
  return (
    <div className="flex flex-row items-start gap-2 border border-blue-400/20 rounded-md px-4 py-3 bg-blue-400/10">
      <div className="flex items-center justify-center w-6 h-6">
        <InformationCircleIcon className="w-5 h-5 text-blue-500" />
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
