"use client"

import React, { useEffect, useState } from "react"
import { usePathname } from "next/navigation"

import { ChevronUpDownIcon } from "@heroicons/react/24/outline"

import NavigationItem, {
  NavigationItemType,
} from "@/components/navigation/navigation-item/navigation-item"
import Avatar from "@/components/interface/avatar/avatar"
import { useAuth } from "@/context/auth-provider"
import { Skeleton } from "@/components/ui/skeleton"

const ProfileItem = ({
  profileItems,
}: {
  profileItems: NavigationItemType[]
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const { user } = useAuth()

  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  const handleClick = () => {
    setIsOpen((prev) => !prev)
  }

  return (
    <div className="flex flex-col gap-2" onMouseLeave={() => setIsOpen(false)}>
      {isOpen && (
        <div className="flex flex-col gap-2 border rounded-md p-2 w-full">
          {profileItems.map((item, index) => (
            <NavigationItem
              key={index}
              divider={item.divider}
              linkDetails={item.linkDetails}
            />
          ))}
        </div>
      )}
      <button
        onClick={handleClick}
        className="flex justify-between border rounded-md p-2 w-full"
      >
        <div className="flex items-center gap-2">
          <Avatar initials={user?.name?.charAt(0) || "DN"} />
          <div className="flex flex-col items-start">
            <span className="text-sm font-medium text-gray-900">
              {user ? user.name : <Skeleton className="w-24 h-4" />}
            </span>
            <span className="text-xs text-gray-500">
              {user?.email || <Skeleton className="w-16 h-3 mt-1" />}
            </span>
          </div>
        </div>
        <ChevronUpDownIcon className="w-4 h-4 text-gray-500" />
      </button>
    </div>
  )
}

export default ProfileItem
