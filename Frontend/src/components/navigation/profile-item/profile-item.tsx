"use client"

import React, { useEffect, useState } from "react"
import { usePathname } from "next/navigation"

import { ChevronUpDownIcon } from "@heroicons/react/24/outline"

import NavigationItem, {
  NavigationItemType,
} from "@/components/navigation/navigation-item/navigation-item"
import Avatar from "@/components/interface/avatar/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { createClient } from "@/lib/utils/supabase/client"

const ProfileItem = ({
  profileItems,
}: {
  profileItems: NavigationItemType[]
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const [user, setUser] = useState<{ name: string; email: string } | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    const fetchUserData = async () => {
      setIsLoading(true)
      try {
        // Get user authentication data
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser()

        if (authUser) {
          // Get user profile from metadata or users table
          const name = authUser.user_metadata?.full_name || "User"
          const email = authUser.email || ""

          setUser({ name, email })
        }
      } catch (error) {
        console.error("Error fetching user data:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchUserData()
  }, [supabase.auth])

  useEffect(() => {
    setIsOpen(false)
  }, [pathname])

  const handleClick = () => {
    setIsOpen((prev) => !prev)
  }

  const getInitials = (name: string) => {
    if (!name) return "U"
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .substring(0, 2)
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
          {isLoading ? (
            <Skeleton className="w-8 h-8 rounded-full" />
          ) : (
            <Avatar initials={user ? getInitials(user.name) : "U"} />
          )}
          <div className="flex flex-col items-start">
            <span className="text-sm font-medium text-gray-900">
              {isLoading ? (
                <Skeleton className="w-24 h-4" />
              ) : (
                user?.name || "User"
              )}
            </span>
            <span className="text-xs text-gray-500">
              {isLoading ? (
                <Skeleton className="w-16 h-3 mt-1" />
              ) : (
                user?.email || "No email"
              )}
            </span>
          </div>
        </div>
        <ChevronUpDownIcon className="w-4 h-4 text-gray-500" />
      </button>
    </div>
  )
}

export default ProfileItem
