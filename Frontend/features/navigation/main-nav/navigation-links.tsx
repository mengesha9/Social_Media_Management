"use client"

import {
  ADDITIONAL_NAV_LINKS,
  MAIN_NAV_LINKS,
  NavLink,
} from "@/constants/navigation"
import { cn } from "@/utils/ui/utils"
import { ChevronDown, ChevronUp, ExternalLinkIcon } from "lucide-react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { useState } from "react"

export default function NavigationLinks({
  section,
}: {
  section: "main" | "additional"
}) {
  // Get the links of the current section
  const links = section === "main" ? MAIN_NAV_LINKS : ADDITIONAL_NAV_LINKS

  return (
    <div className="flex flex-col gap-2">
      {links.map((link, index) => (
        <NavigationLink key={index} link={link} />
      ))}
    </div>
  )
}

export function NavigationLink({
  link,
  onClick,
  className,
  iconSize = "default",
  variant = "default",
  reverse = false,
  isActive = false,
}: {
  link: NavLink
  onClick?: () => void
  className?: string
  iconSize?: "default" | "sm"
  variant?: "default" | "dangerous"
  reverse?: boolean
  isActive?: boolean
}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)

  // Get the current pathname
  const pathname = usePathname()
  // Get the search params
  const searchParams = useSearchParams()

  // Get the pathname without the query params
  const path = pathname.split("?")[0]

  // Check if the current path is the same as the link href
  // For regular nav links, we don't consider search params
  const isDropdownParentActive = link.dropdown && link.dropdown.some(item => 
    item.href?.split("?")[0] === path
  )
  
  // Always prioritize the isActive prop if it's explicitly provided
  // Otherwise calculate active state based on the link type
  const isItemActive = isActive !== undefined
    ? isActive 
    : (link.href ? path === link.href?.split("?")[0] : isDropdownParentActive)

  const navigationLinkClasses = {
    default: cn(
      "group text-md flex cursor-pointer flex-row items-center justify-between rounded-md border border-transparent bg-white p-2 text-gray-800 transition-colors duration-200 ease-in-out hover:border-gray-100 hover:bg-gray-100 hover:text-gray-900",
      isItemActive && "border-gray-200 bg-gray-100 font-medium text-gray-900",
      className
    ),
    dangerous: cn(
      "group text-md flex cursor-pointer flex-row items-center justify-between rounded-md border border-transparent bg-white p-2 text-red-500 transition-colors duration-200 ease-in-out hover:border-red-100 hover:bg-red-100 hover:text-red-600",
      className
    ),
  }

  if (onClick || link.dropdown) {
    return (
      <div className="flex flex-col gap-1">
        <button
          onClick={() => {
            if (link.dropdown) {
              setIsDropdownOpen(!isDropdownOpen)
            } else {
              onClick?.()
            }
          }}
          className={cn(
            navigationLinkClasses[variant],
            "justify-start gap-3",
            reverse && "flex-row-reverse justify-between text-sm",
            className
          )}
          type="button"
        >
          <link.icon
            className={cn(
              "stroke-[1.8] group-hover:stroke-[2]",
              iconSize === "default" && "h-5 w-5",
              iconSize === "sm" && "h-4 w-4"
            )}
          />
          <span className="text-md font-normal group-hover:font-medium">
            {link.label}
          </span>
          {link.dropdown && isDropdownOpen && (
            <ChevronUp className="ml-auto h-4 w-4" />
          )}
          {link.dropdown && !isDropdownOpen && (
            <ChevronDown className="ml-auto h-4 w-4" />
          )}
        </button>
        {link.dropdown && isDropdownOpen && (
          <div className="flex flex-col gap-1 pb-1">
            {link.dropdown?.map((dropdown, index) => {
              // Extract base path and tab param from dropdown href
              const dropdownPath = dropdown.href?.split("?")[0] || ""
              
              // Extract the tab value from dropdown href
              const hrefTabMatch = dropdown.href?.match(/[?&]tab=([^&]*)/)
              const dropdownTab = hrefTabMatch ? hrefTabMatch[1] : null
              
              // Get current tab param from URL
              const currentTab = searchParams.get("tab")
              
              // Item is active if paths match AND tab params match
              // If dropdown has no tab param, it's only active when URL has no tab param
              // If dropdown has a tab param, it's only active when that exact tab is in the URL
              const isDropdownActive = 
                path === dropdownPath && 
                dropdownTab === currentTab

              console.log({
                href: dropdown.href,
                path: path,
                dropdownPath: dropdownPath,
                currentTab: currentTab,
                dropdownTab: dropdownTab,
                isActive: isDropdownActive
              })

              // Use a direct Link component for dropdown items instead of recursive NavigationLink
              return dropdown.href ? (
                <NavigationLink
                  key={index}
                  link={dropdown}
                  iconSize="sm"
                  reverse={true}
                  className="text-sm"
                  isActive={isDropdownActive}
                />
              ) : null;
            })}
          </div>
        )}
      </div>
    )
  } else if (link.href) {
    return (
      <Link
        href={link.href}
        className={cn(navigationLinkClasses[variant], className)}
        aria-label={link.label}
        target={link.blank ? "_blank" : undefined}
      >
        <div
          className={cn(
            "flex flex-1 flex-row items-center gap-3",
            reverse && "flex-row-reverse justify-between"
          )}
        >
          <link.icon
            className={cn(
              "stroke-[1.8] group-hover:stroke-[2]",
              iconSize === "default" && "h-5 w-5",
              iconSize === "sm" && "h-4 w-4"
            )}
          />
          <span className="text-md font-normal group-hover:font-medium">
            {link.label}
          </span>
        </div>
        {link.blank && <ExternalLinkIcon className="h-4 w-4" />}
      </Link>
    )
  }

  return <></>
}
