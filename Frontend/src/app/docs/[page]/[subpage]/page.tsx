import HeaderContent from "@/components/docs/content/header-content"
import { getPageContent } from "@/lib/constants/docs-data"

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

  return (
    <div className="animate-appear flex flex-col justify-between">
      <div className="flex flex-col gap-8">
        {content.sections.map((section) => {
          if (
            section.type === "header" ||
            section.type === "header-2" ||
            section.type === "header-3"
          ) {
            return (
              <div key={section.id} className="flex flex-col gap-1">
                {section.sectionContent.map((content, index) => (
                  <HeaderContent
                    key={index}
                    data={content}
                    variation={
                      section.type as "header" | "header-2" | "header-3"
                    }
                  />
                ))}
              </div>
            )
          } else if (section.type === "card") {
            return (
              <div key={section.id}>
                <h4>{section.type}</h4>
              </div>
            )
          } else {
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
