import { ContentBlock, textContent } from "@/lib/constants/docs/content-block"
import { cn } from "@/lib/utils"

export default function HeaderContent({
  data,
  variation,
}: {
  data: ContentBlock
  variation: "header" | "header-2" | "header-3"
}) {
  const classVariation = {
    header: {
      header: "text-2xl font-semibold text-gray-950",
      description: "text-base font-normal text-gray-600",
    },
    "header-2": {
      header: "text-xl font-semibold text-gray-950",
      description: "text-base font-normal text-gray-600",
    },
    "header-3": {
      header: "text-lg font-semibold text-gray-950",
      description: "text-sm font-normal text-gray-600",
    },
  }

  const headerComponent = (
    <h1 className={classVariation[variation].header}>
      {(data.content as textContent).text}
    </h1>
  )

  const descriptionComponent = (
    <p className={classVariation[variation].description}>
      {(data.content as textContent).text}
    </p>
  )

  const subtitleComponent = (
    <p
      className={cn(
        "text-sm font-normal text-gray-500",
        data.position === 1 ? "pb-1" : ""
      )}
    >
      {(data.content as textContent).text}
    </p>
  )

  if (data.contentType === "header" && "text" in data.content)
    return headerComponent
  else if (data.contentType === "description" && "text" in data.content)
    return descriptionComponent
  else if (data.contentType === "subtitle" && "text" in data.content)
    return subtitleComponent
  else return null
}
