import { cn } from "@/lib/utils"
import { ContentType, textContent } from "@/lib/types/docs"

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

  const Tag = paragraphTags[type as keyof typeof paragraphTags] || "div"
  return (
    <Tag
      className={cn(
        paragraphClasses[type as keyof typeof paragraphClasses],
        className
      )}
    >
      {data.text}
    </Tag>
  )
}
