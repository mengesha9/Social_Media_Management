"use client"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { InfoIcon } from "lucide-react"
import { useState } from "react"

interface TemplateTagDescriptionItemProps {
  header: string
  icon: React.ReactNode
  tags: string[]
  tooltip?: string
}

export default function TemplateTagDescriptionItem({
  header,
  icon,
  tags,
  tooltip,
}: TemplateTagDescriptionItemProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  const displayedTags = isExpanded ? tags : tags.slice(0, 3)
  const remainingCount = tags.length - 3

  return (
    <div className="flex flex-col gap-1">
      <h3 className="flex items-center gap-2 text-lg font-medium ml-1">
        {icon}
        {header}
        {tooltip && (
          <Tooltip>
            <TooltipTrigger asChild>
              <InfoIcon className="w-4 h-4" />
            </TooltipTrigger>
            <TooltipContent variant="info">{tooltip}</TooltipContent>
          </Tooltip>
        )}
      </h3>
      <div className="flex flex-wrap gap-2">
        {displayedTags.map((tag) => (
          <div
            key={tag}
            className="text-gray-700 rounded-full bg-muted px-3 text-sm py-1"
          >
            {tag}
          </div>
        ))}
        {!isExpanded && remainingCount > 0 && (
          <button
            onClick={() => setIsExpanded(true)}
            className="text-gray-700 rounded-full px-3 text-sm py-1 border hover:bg-border transition-colors duration-75 shadow-sm"
          >
            +{remainingCount} more
          </button>
        )}
        {isExpanded && (
          <button
            onClick={() => setIsExpanded(false)}
            className="text-gray-700 rounded-full px-3 text-sm py-1 border hover:bg-border transition-colors duration-75 shadow-sm"
          >
            Show less
          </button>
        )}
      </div>
    </div>
  )
}
