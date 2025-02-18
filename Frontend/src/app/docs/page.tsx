import HeaderContent from "@/components/docs/content/header-content"
import { getPageContent } from "@/lib/constants/docs-data"

export default async function OverviewPage() {
  const content = getPageContent("overview")

  if (!content) {
    return <div>Page not found</div>
  }

  return (
    <div className="animate-appear flex flex-col justify-between">
      <div className="flex flex-col gap-8">
        {content.sections.map((section, index) => {
          if (
            section.type === "header" ||
            section.type === "header-2" ||
            section.type === "header-3"
          ) {
            return (
              <div className="flex flex-col gap-4" key={index}>
                <div className="flex flex-col gap-1">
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
                {section.sections.map((subSection, index) => {
                  if (subSection.type === "card") {
                    return (
                      <div
                        key={index}
                        className="flex flex-col gap-1 border border-gray-200 rounded-md p-4"
                      >
                        {subSection.sections.map((section, index) => {
                          return (
                            <div key={index} className="flex flex-col gap-1">
                              {section.sectionContent.map((content) => {
                                return (
                                  <HeaderContent
                                    key={content.id}
                                    data={content}
                                    variation={
                                      section.type as
                                        | "header"
                                        | "header-2"
                                        | "header-3"
                                    }
                                  />
                                )
                              })}
                            </div>
                          )
                        })}
                      </div>
                    )
                  }
                })}
              </div>
            )
          } else if (section.type === "card") {
            return (
              <div
                key={index}
                className="flex flex-col gap-1 border border-gray-200 rounded-md p-4"
              >
                {section.sections.map((section, index) => {
                  return (
                    <div key={index} className="flex flex-col gap-1">
                      {section.sectionContent.map((content) => {
                        return (
                          <HeaderContent
                            key={content.id}
                            data={content}
                            variation={
                              section.type as "header" | "header-2" | "header-3"
                            }
                          />
                        )
                      })}
                    </div>
                  )
                })}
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
