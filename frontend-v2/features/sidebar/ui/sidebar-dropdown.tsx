"use client"

import Link from "next/link"
import { ChevronDownIcon } from "@heroicons/react/24/outline"
import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { motion } from "motion/react"
import { cn } from "@/utils/ui/utils"

export function SidebarDropdown({
  href,
  title,
  items,
}: {
  href: string
  title: string
  items?: { type: string; href: string; title: string }[]
}) {
  const [isOpen, setIsOpen] = useState(false)

  const pathname = usePathname()
  const isDropdownActive = pathname === href

  useEffect(() => {
    if (pathname === href) {
      setIsOpen(true)
    }
  }, [pathname, href])

  const handleDropdownClick = () => {
    if (isDropdownActive) {
      setIsOpen((prevIsOpen) => !prevIsOpen)
    } else if (!isDropdownActive) {
      setIsOpen(true)
    }
  }

  return (
    <div className="flex flex-col">
      <Link
        href={href}
        className={`flex flex-row items-center justify-between gap-3 rounded-md border p-2 pl-3 transition-all duration-100 ease-in-out ${
          isDropdownActive ? "border-gray-200 bg-gray-50" : "border-transparent"
        }`}
        onClick={handleDropdownClick}
      >
        <span className="text-sm font-medium text-gray-700">{title}</span>
        <ChevronDownIcon
          className={`h-3 w-3 stroke-2 text-gray-700 transition-all duration-100 ease-in-out ${!isOpen ? "rotate-180" : ""}`}
        />
      </Link>
      <motion.ul
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: isOpen ? "auto" : 0, opacity: isOpen ? 1 : 0 }}
        transition={{ duration: 0.3 }}
        className={cn(
          isOpen ? "mt-1 flex" : "mt-0 hidden",
          "flex flex-col gap-1 overflow-hidden pl-4 transition-[margin-top] duration-100"
        )}
      >
        {items?.map((subItem, subIndex) => {
          if (subItem.type === "link") {
            const { href, title } = subItem
            const isSubItemActive = pathname === href
            return (
              <li key={subIndex}>
                <Link
                  href={href}
                  className={`flex flex-row items-center justify-between gap-3 rounded-md border p-2 pl-3 transition-all duration-100 ease-in-out ${
                    isSubItemActive
                      ? "border-gray-200 bg-gray-50"
                      : "border-transparent"
                  }`}
                >
                  <span className="text-sm font-medium text-gray-700">
                    {title}
                  </span>
                </Link>
              </li>
            )
          }
        })}
      </motion.ul>
    </div>
  )
}
