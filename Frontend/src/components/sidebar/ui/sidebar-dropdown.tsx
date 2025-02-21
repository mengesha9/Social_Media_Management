"use client"

import Link from "next/link"
import { ChevronDownIcon } from "@heroicons/react/24/outline"
import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { motion } from "motion/react"
import { cn } from "@/lib/utils"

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
        className={`flex flex-row items-center justify-between gap-3 p-2 pl-3 rounded-md border transition-all ease-in-out duration-100 ${
          isDropdownActive ? "bg-gray-50 border-gray-200" : "border-transparent"
        }`}
        onClick={handleDropdownClick}
      >
        <span className="text-sm font-medium text-gray-700">{title}</span>
        <ChevronDownIcon
          className={`w-3 h-3 text-gray-700 stroke-2 transition-all ease-in-out duration-100 ${!isOpen ? "rotate-180" : ""}`}
        />
      </Link>
      <motion.ul
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: isOpen ? "auto" : 0, opacity: isOpen ? 1 : 0 }}
        transition={{ duration: 0.3 }}
        className={cn(
          isOpen ? "flex mt-1" : "hidden mt-0",
          "overflow-hidden flex flex-col gap-1 pl-4 transition-[margin-top] duration-100"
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
                  className={`flex flex-row items-center justify-between gap-3 p-2 pl-3 rounded-md border transition-all ease-in-out duration-100 ${
                    isSubItemActive
                      ? "bg-gray-50 border-gray-200"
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
