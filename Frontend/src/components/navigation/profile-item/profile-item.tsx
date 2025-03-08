"use client"

import React, { useEffect, useState } from "react"

import { ChevronUpDownIcon } from "@heroicons/react/24/outline"

import NavigationItem, {
  NavigationItemType,
} from "@/components/navigation/navigation-item/navigation-item"
import Avatar from "@/components/interface/avatar/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { createClient } from "@/lib/utils/supabase/client"

// Match the schema from @/db/schema/user/user-schema.ts
interface UserData {
  id: string
  fullName: string
  email: string
  emailVerified: boolean
  createdAt: Date
}

const ProfileItem = ({
  profileItems,
}: {
  profileItems: NavigationItemType[]
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [userData, setUserData] = useState<UserData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchUser = async () => {
      try {
        setIsLoading(true)
        setError(null)
        const supabase = createClient()
        
        // First check if we're authenticated
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        
        if (authError || !user) {
          setError("Not authenticated")
          return
        }

        // Then fetch user data from our API
        const response = await fetch("/api/user/getData")
        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.error || "Failed to fetch user data")
        }
        const data = await response.json()
        setUserData(data)
      } catch (error) {
        console.error("Error fetching user data:", error)
        setError(error instanceof Error ? error.message : "Failed to fetch user data")
      } finally {
        setIsLoading(false)
      }
    }

    fetchUser()
  }, [])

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
          <Avatar initials={userData?.fullName?.charAt(0) || "?"} />
          <div className="flex flex-col items-start">
            <span className="text-sm font-medium text-gray-900">
              {isLoading ? (
                <Skeleton className="w-24 h-4" />
              ) : error ? (
                "Not signed in"
              ) : (
                <>Hey {userData?.fullName || "there"}!</>
              )}
            </span>
            <span className="text-xs text-gray-500">
              {isLoading ? (
                <Skeleton className="w-16 h-3 mt-1" />
              ) : error ? (
                "Please sign in"
              ) : (
                userData?.email || "No email"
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
