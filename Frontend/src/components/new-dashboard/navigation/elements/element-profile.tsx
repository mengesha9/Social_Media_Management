"use client"

import { cn } from "@/lib/utils"
import { signOut } from "@/new-src/actions/auth"
import { NavigationLink } from "@/new-src/constants/navigation/types"
import { ChevronsUpDown } from "lucide-react"
import { useState } from "react"
import IconRender from "../../icon/icon-render"

export default function ElementProfile({ links }: { links: NavigationLink[] }) {
  const [isOpen, setIsOpen] = useState(false)

  const handleClick = () => {
    setIsOpen((prev) => !prev)
  }

  return (
    <div className="flex flex-col gap-2">
      {isOpen && (
        <div className="flex flex-col gap-2 border border-gray-200 rounded-md p-2">
          {links.map((link) => (
            <ElementProfileLink key={link.label} link={link} />
          ))}
        </div>
      )}
      <button
        type="button"
        className="flex flex-row items-center justify-between p-2 border border-gray-200 rounded-md mb-4"
        onClick={handleClick}
      >
        <div className="flex flex-row items-center gap-2">
          <ElementProfileAvatar />
          <div className="flex flex-col items-start">
            <span className="text-sm font-medium">Donald Nash</span>
            <span className="text-xs text-gray-500">dj@heysquib.com</span>
          </div>
        </div>
        <div className="flex flex-row items-start h-full pt-1">
          <ChevronsUpDown className="w-4 h-4 text-gray-500" />
        </div>
      </button>
    </div>
  )
}

function ElementProfileAvatar() {
  return (
    <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
      <span className="text-sm font-medium text-gray-700">DN</span>
    </div>
  )
}

function ElementProfileLink({ link }: { link: NavigationLink }) {
  const buttonClasses = {
    default: "hover:bg-gray-50 text-gray-700 hover:text-gray-900",
    danger: "hover:bg-red-50 text-red-700 hover:text-red-900",
  }

  const isSignOut = link.label === "Sign Out"

  const handleLogout = async () => {
    await signOut()
  }

  return (
    <button
      type="button"
      onClick={isSignOut ? handleLogout : undefined}
      className={cn(
        "flex flex-row justify-between items-center p-2 rounded-md",
        buttonClasses[link.variant]
      )}
    >
      <div className="flex flex-row items-center gap-2">
        <IconRender iconName={link.iconName} className="w-4 h-4" />
        <span className="text-sm">{link.label}</span>
      </div>
    </button>
  )
}
