"use client"

import Link from "next/link"
import { createElement } from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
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
        className={`flex flex-row items-center gap-3 p-2 pl-3 rounded-md border transition-all ease-in-out duration-100 ${
          isActive ? "bg-gray-50 border-gray-200" : "border-transparent"
        }`}
      >
        {IconComponent && (
          <div
            className={cn(
              "w-fit h-fit p-1 rounded-md bg-gray-100 flex items-center justify-center border border-gray-200",
              isActive && "bg-purple-500 border-purple-500"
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
