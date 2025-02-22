import { cn } from "@/lib/utils"
import { ContentType, textContent } from "@/lib/types/docs"
import { Markdown } from "@react-email/components"

const paragraphTags = {
  paragraph: "p",
  subtitle: "span",
} as const

type ParagraphContentProps = {
  type: ContentType
  data: textContent
  className?: string
}

export default function ParagraphContent({
  type,
  data,
  className,
}: ParagraphContentProps) {
  const paragraphClasses = {
    paragraph: "text-sm font-normal text-gray-800",
    subtitle: "text-xs font-semibold text-gray-600",
  }

  if (data.format === "markdown" && type === "paragraph") {
    return (
      <Markdown
        markdownCustomStyles={{
          p: {
            fontSize: "0.875rem",
            lineHeight: "1.25rem",
            color: "#1f2937",
          },
        }}
      >
        {data.text}
      </Markdown>
    )
  }

  const Tag = paragraphTags[type as keyof typeof paragraphTags] || "div"
  return (
    <Tag
      className={cn(
        paragraphClasses[type as keyof typeof paragraphClasses],
        className,
        "text-sm text-gray-800"
      )}
    >
      {data.text}
    </Tag>
  )
}
