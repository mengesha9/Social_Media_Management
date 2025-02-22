import { ContentType, textContent } from "@/lib/types/docs"
import SectionLink from "./ui/section-link"
import { cn } from "@/lib/utils"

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
  return (
    <div
      className={cn("relative w-fit h-fit group", {
        "cursor-default": type !== "header-4",
      })}
      id={type !== "header-4" ? "section-header" : undefined}
    >
      <Tag className={headerClasses[type as keyof typeof headerClasses]}>
        {data.text}
      </Tag>
      <div id={slug} className="absolute -top-28 left-0 h-full w-full z-10" />
      {type !== "header-4" && (
        <SectionLink
          slug={slug || ""}
          className="absolute -left-8 top-1/2 -translate-y-1/2 z-10 opacity-0 group-hover:opacity-100 hover:opacity-100 transition-opacity duration-300"
        />
      )}
    </div>
  )
}
