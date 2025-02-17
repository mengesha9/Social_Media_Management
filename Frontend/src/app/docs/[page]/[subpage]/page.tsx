import {
  ContentBlock,
  getContentBlocks,
  SectionBlockContent,
} from "@/lib/constants/docs-data"

export default async function DocSubPage({
  params,
}: {
  params: Promise<{ page: string; subpage: string }>
}) {
  const slug = await params
  const subpage = slug.subpage

  const content = getContentBlocks(subpage)

  if (!content) {
    return <div>Page not found</div>
  }

  return (
    <div className="animate-appear flex flex-col justify-between">
      <div className="flex flex-col gap-4">
        {content?.map((block: SectionBlockContent, index: number) => {
          if (block.type === "header") {
            return (
              <div className="flex flex-col gap-2" key={index}>
                {block.content.map((content: ContentBlock, index: number) => {
                  return (
                    <div key={index}>
                      {content.type === "subtitle" && (
                        <p className="text-sm text-muted-foreground">
                          {content.content.text}
                        </p>
                      )}
                      {content.type === "header" && (
                        <h1 className="text-2xl font-bold">
                          {content.content.text}
                        </h1>
                      )}
                      {content.type === "description" && (
                        <p className="text-gray-500">{content.content.text}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          }
          return <div key={index}>Testing</div>
        })}
      </div>
    </div>
  )
}
