import { ContentType, textContent } from "@/types/docs"
import SectionLink from "./ui/section-link"
import { cn } from "@/utils/ui/utils"
import ReactMarkdown from "react-markdown"

const headerTags = {
  "header-1": "h1",
  "header-2": "h2",
  "header-3": "h3",
  "header-4": "h4",
} as const

type HeaderContentProps = {
  type: ContentType
  data: textContent
}

export default function HeaderContent({ type, data }: HeaderContentProps) {
  const headerClasses = {
    "header-1": "text-2xl font-medium",
    "header-2": "text-xl font-medium",
    "header-3": "text-lg font-medium",
    "header-4": "text-base font-medium",
  } as const

  const slug = data.slug

  const Tag = headerTags[type as keyof typeof headerTags] || "div"

  // Render content based on format
  const renderContent = () => {
    if (data.format === "markdown") {
      return (
        <ReactMarkdown
          components={{
            // Override the default components to use our styled headers
            h1: ({ node, ...props }) => (
              <span className={headerClasses["header-1"]} {...props} />
            ),
            h2: ({ node, ...props }) => (
              <span className={headerClasses["header-2"]} {...props} />
            ),
            h3: ({ node, ...props }) => (
              <span className={headerClasses["header-3"]} {...props} />
            ),
            h4: ({ node, ...props }) => (
              <span className={headerClasses["header-4"]} {...props} />
            ),
            p: ({ node, ...props }) => <span {...props} />,
          }}
        >
          {data.text}
        </ReactMarkdown>
      )
    }

    return data.text
  }

  return (
    <div
      className={cn("group relative h-fit w-fit", {
        "cursor-default": type !== "header-4",
      })}
    >
      <Tag
        className={headerClasses[type as keyof typeof headerClasses]}
        id={slug || undefined}
        data-section-header
      >
        {renderContent()}
      </Tag>
      {type !== "header-4" && (
        <SectionLink
          slug={slug || ""}
          className="absolute top-1/2 -left-8 z-10 -translate-y-1/2 opacity-0 transition-opacity duration-300 group-hover:opacity-100 hover:opacity-100"
        />
      )}
    </div>
  )
}
