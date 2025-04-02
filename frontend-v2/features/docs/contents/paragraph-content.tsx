import { cn } from "@/utils/ui/utils"
import { ContentType, textContent } from "@/types/docs"
import ReactMarkdown from "react-markdown"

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
      <div className="prose prose-sm max-w-none">
        <ReactMarkdown>{data.text}</ReactMarkdown>
      </div>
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
