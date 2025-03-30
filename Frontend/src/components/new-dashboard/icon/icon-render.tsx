import { cn } from "@/lib/utils"
import {
  BookIcon,
  BotIcon,
  LayoutGridIcon,
  LogOutIcon,
  SettingsIcon,
  TriangleAlertIcon,
} from "lucide-react"
import React from "react"

const iconMap = {
  "layout-grid": LayoutGridIcon,
  bot: BotIcon,
  settings: SettingsIcon,
  book: BookIcon,
  "log-out": LogOutIcon,
  "triangle-alert": TriangleAlertIcon,
}

export default function IconRender({
  iconName,
  className,
}: {
  iconName: string
  className?: string
}) {
  return React.createElement(iconMap[iconName as keyof typeof iconMap], {
    className: cn("w-5 h-5 stroke-[1.8]", className),
  })
}
