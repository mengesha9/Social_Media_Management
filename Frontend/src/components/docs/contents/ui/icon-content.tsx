"use client"

import React from "react"
import { iconContent } from "@/lib/types/docs"
import { CircleStackIcon } from "@heroicons/react/24/solid"

export default function IconContent({ data }: { data: iconContent }) {
  const iconMap: { [key: string]: React.ElementType } = {
    "circle-stack": CircleStackIcon,
  }

  const IconComponent = iconMap[data.iconName.trim()]

  if (!IconComponent) {
    return <div>Icon not found</div>
  }

  return (
    <div className="flex items-center justify-center w-fit">
      <IconComponent className="h-6 w-6" />
    </div>
  )
}
