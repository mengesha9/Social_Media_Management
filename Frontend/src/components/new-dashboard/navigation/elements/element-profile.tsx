"use client"

import { cn } from "@/lib/utils"
import { NavigationLink } from "@/new-src/constants/navigation/types"
import { createClient } from "@/new-src/utils/supabase/client"
import { User } from "@supabase/supabase-js"
import { ChevronsUpDown } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import IconRender from "../../icon/icon-render"

export default function ElementProfile({
  links,
  user,
}: {
  links: NavigationLink[]
  user?: User
}) {
  const [isOpen, setIsOpen] = useState(false)

  const handleClick = () => {
    setIsOpen((prev) => !prev)
  }

  const fullName = user?.user_metadata.full_name
    ? user.user_metadata.full_name
    : "Anonymous User"

  const email = user?.email

  const initials = fullName
    .split(" ")
    .map((name: string) => name[0])
    .join("")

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
          <ElementProfileAvatar initials={initials} />
          <div className="flex flex-col items-start">
            <span className="text-sm font-medium">{fullName}</span>
            <span className="text-xs text-gray-500">{email}</span>
          </div>
        </div>
        <div className="flex flex-row items-start h-full pt-1">
          <ChevronsUpDown className="w-4 h-4 text-gray-500" />
        </div>
      </button>
    </div>
  )
}

function ElementProfileAvatar({ initials }: { initials: string }) {
  return (
    <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
      <span className="text-sm font-medium text-gray-700">{initials}</span>
    </div>
  )
}

function ElementProfileLink({ link }: { link: NavigationLink }) {
  const router = useRouter()

  const buttonClasses = {
    default: "text-gray-700 hover:bg-gray-50 hover:text-gray-900",
    danger: "text-red-500 hover:bg-red-100/30 hover:text-red-600",
  }

  const isSignOut = link.label === "Sign Out"

  const handleLogout = async () => {
    const client = createClient()
    await client.auth.signOut()
    router.refresh()
  }

  return (
    <button
      type="button"
      onClick={isSignOut ? handleLogout : undefined}
      className={cn(
        "flex flex-row justify-between items-center px-[10px] py-[10px] rounded-md",
        buttonClasses[link.variant ?? "default"]
      )}
    >
      <div className="flex flex-row items-center gap-2">
        <IconRender iconName={link.iconName} className="w-4 h-4" />
        <span className="text-sm">{link.label}</span>
      </div>
    </button>
  )
}
