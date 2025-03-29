"use client"

import { cn } from "@/lib/utils"
import { createClient } from "@/lib/utils/supabase/client"
import { HomeIcon } from "@heroicons/react/24/outline"
import { ExternalLink } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import React from "react"

export type NavigationItemType = {
  divider: boolean
  linkDetails?: {
    icon: React.ElementType
    name: string
    href?: string
    text?: string
    onClick?: () => void
    type?: "link" | "button"
    size?: "sm" | "md"
    variant?: "primary" | "danger"
    disabled?: boolean
    isLogout?: boolean
    target?: string
    button?: {
      text?: string
      number?: number
    }
  }
}

const NavigationItem = ({ divider, linkDetails }: NavigationItemType) => {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  if (divider) {
    return <div className="h-px bg-gray-200 w-full rounded-md" />
  }

  if (!linkDetails) {
    return null
  }

  const {
    icon: Icon = HomeIcon,
    name = "Home",
    href = "/",
    onClick = () => {},
    type = "link",
    variant = "primary",
    size = "md",
    disabled = false,
    isLogout = false,
    text = "",
    target,
  } = linkDetails

  const sizeClass = {
    sm: {
      icon: "w-4 h-4 stroke-[1.5]",
      text: "text-sm",
    },
    md: {
      icon: "w-5 h-5 stroke-[1.5]",
      text: "text-md",
    },
  }

  const pathNameWithoutQueryParams = pathname.split("?")[0]
  const hrefWithoutQueryParams = href.split("?")[0]

  const isActive =
    pathNameWithoutQueryParams.startsWith(hrefWithoutQueryParams) ||
    pathNameWithoutQueryParams.includes(hrefWithoutQueryParams)

  const handleClick = async () => {
    if (isLogout) {
      // Handle logout
      await supabase.auth.signOut()
      router.push("/login")
      router.refresh()
    } else {
      // Call the original onClick handler
      onClick()
    }
  }

  if (type === "button" || disabled) {
    return (
      <button
        onClick={handleClick}
        disabled={disabled}
        className={cn(
          "group flex justify-between items-center px-2 py-2 rounded-md transition-all duration-300",
          disabled ? "cursor-not-allowed" : "",
          variant === "danger"
            ? "bg-white hover:bg-red-500"
            : isActive
              ? "bg-gray-50"
              : disabled
                ? "bg-white"
                : "bg-white hover:bg-gray-100"
        )}
      >
        <div
          className={cn("flex items-center gap-2", disabled && "opacity-70")}
        >
          {React.createElement(Icon, {
            className: cn(
              sizeClass[size].icon,
              variant === "danger" ? "group-hover:text-white" : "",
              "text-gray-800"
            ),
          })}
          <span
            className={cn(
              sizeClass[size].text,
              "font-medium",
              variant === "danger"
                ? "text-gray-600 group-hover:text-white"
                : isActive
                  ? "text-gray-900"
                  : disabled
                    ? "text-gray-600"
                    : "text-gray-600 group-hover:text-gray-900"
            )}
          >
            {name}
          </span>
        </div>
        {text && (
          <span className="opacity-80 text-xs font-semibold text-gray-700 border border-gray-200 rounded-full px-2 py-[2px]">
            {text}
          </span>
        )}
      </button>
    )
  }

  return (
    <Link
      href={href}
      target={target}
      className={cn(
        "group flex items-center justify-between px-2 py-2 rounded-md",
        isActive ? "bg-gray-50" : "bg-white hover:bg-gray-50"
      )}
    >
      <div className="flex items-center gap-2">
        {React.createElement(Icon, {
          className: cn(sizeClass[size].icon, "text-gray-800"),
        })}
        <span
          className={cn(
            sizeClass[size].text,
            "font-medium",
            isActive
              ? "text-gray-900"
              : "text-gray-600 group-hover:text-gray-900"
          )}
        >
          {name}
        </span>
      </div>
      {target === "_blank" && (
        <ExternalLink className="w-5 h-5 text-gray-500" />
      )}
    </Link>
  )
}

export default NavigationItem
