import { ContentType, textContent } from "@/lib/types/docs"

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
    "header-1": "text-3xl font-medium",
    "header-2": "text-2xl font-medium",
    "header-3": "text-xl font-medium",
    "header-4": "text-lg font-medium",
  } as const

  const Tag = headerTags[type as keyof typeof headerTags] || "div"
  return (
    <Tag className={headerClasses[type as keyof typeof headerClasses]}>
      {data.text}
    </Tag>
  )
}
