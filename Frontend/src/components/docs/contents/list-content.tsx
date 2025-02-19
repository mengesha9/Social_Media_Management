import { cn } from "@/lib/utils"
import { listContent, listItem } from "@/lib/types/docs"

const listTags = {
  unorderedList: "ul",
  orderedList: "ol",
} as const

type ListContentProps = {
  data: listContent
}

export default function ListContent({ data }: ListContentProps) {
  const Tag = data.ordered ? listTags.orderedList : listTags.unorderedList

  const renderListItem = (item: listItem, key: number) => (
    <li
      key={key}
      className={cn(
        data.ordered ? "list-decimal" : "list-disc",
        "list-inside text-base font-normal text-gray-700"
      )}
    >
      <span className="text-gray-700 font-medium">
        {item.label && `${item.label}:`}
      </span>{" "}
      {item.content}
    </li>
  )

  return (
    <Tag className="pl-1">
      {data.items.map((item, index) =>
        Array.isArray(item) ? (
          <Tag key={index} className="pl-4">
            {item.map((subItem, subIndex) => renderListItem(subItem, subIndex))}
          </Tag>
        ) : (
          renderListItem(item, index)
        )
      )}
    </Tag>
  )
}
