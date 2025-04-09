"use client"

import Link from "next/link"
import { createElement } from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/utils/ui/utils"
import { CheckBadgeIcon, RocketLaunchIcon } from "@heroicons/react/24/outline"

const iconMap: Record<string, React.ElementType> = {
  "check-badge": CheckBadgeIcon,
  "rocket-launch": RocketLaunchIcon,
}

export function SidebarIconLink({
  href,
  title,
  icon,
}: {
  href: string
  title: string
  icon: string | null
}) {
  const pathname = usePathname()
  const isActive = pathname === href

  const IconComponent = icon ? iconMap[icon] : null

  return (
    <div className="flex flex-col gap-2">
      <Link
        href={href}
        className={`flex flex-row items-center gap-3 rounded-md border p-2 pl-3 transition-all duration-100 ease-in-out ${
          isActive ? "border-gray-200 bg-gray-50" : "border-transparent"
        }`}
      >
        {IconComponent && (
          <div
            className={cn(
              "flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 bg-gray-100 p-1",
              isActive && "border-purple-500 bg-purple-500"
            )}
          >
            {createElement(IconComponent, {
              className: cn("w-5 h-5 text-gray-700", isActive && "text-white"),
            })}
          </div>
        )}
        <span className="text-sm font-medium">{title}</span>
      </Link>
    </div>
  )
}
