import HeaderContent from "@/components/docs/content/header-content"
import { getPageContent, SectionContent } from "@/lib/constants/docs-data"
import { ContentBlock } from "@/lib/constants/docs/content-block"

export default async function DocSubPage({
  params,
}: {
  params: Promise<{ page: string; subpage: string }>
}) {
  const slug = await params
  const subpage = slug.subpage

  const content = getPageContent(subpage)

  if (!content) {
    return <div>Page not found</div>
  }

  const renderSectionContent = (section: SectionContent) => (
    <div className="flex flex-col gap-1">
      {section.sectionContent.map((content: ContentBlock) => (
        <HeaderContent
          key={content.id}
          data={content}
          variation={section.type as "header" | "header-2" | "header-3"}
        />
      ))}
    </div>
  )

  const renderCardSection = (section: SectionContent, index: number) => (
    <div
      key={index}
      className="flex flex-col gap-1 border border-gray-200 rounded-md p-4"
    >
      {section.sections.map((subSection, subIndex) => (
        <div key={subIndex} className="flex flex-col gap-1">
          {renderSectionContent(subSection)}
        </div>
      ))}
    </div>
  )

  return (
    <div className="animate-appear flex flex-col justify-between">
      <div className="flex flex-col gap-8">
        {content.sections.map((section: SectionContent, index: number) => {
          switch (section.type) {
            case "header":
            case "header-2":
            case "header-3":
              return (
                <div className="flex flex-col gap-4" key={index}>
                  {renderSectionContent(section)}
                  {section.sections.map((subSection, subIndex) =>
                    subSection.type === "card"
                      ? renderCardSection(subSection, subIndex)
                      : null
                  )}
                </div>
              )
            case "card":
              return renderCardSection(section, index)
            default:
              return (
                <div key={section.id}>
                  <h1>Section type not found</h1>
                </div>
              )
          }
        })}
      </div>
    </div>
  )
}
