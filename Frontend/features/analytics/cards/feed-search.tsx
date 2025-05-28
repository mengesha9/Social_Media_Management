"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/utils/ui/utils"
import { SearchIcon } from "lucide-react"
import Image from "next/image"
import { useState } from "react"

export type feedItem = {
  username: string
  profilePicture: string
}

export default function FeedSearchCard({
  title,
  placeholder,
  users,
}: {
  title: string
  placeholder?: string
  users: feedItem[]
}) {
  const [showSearch, setShowSearch] = useState(true)
  const [search, setSearch] = useState("")

  const filteredUsernames = users.filter((user) =>
    user.username.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col rounded-md border border-gray-200">
      <div className="flex items-center justify-between p-4">
        <h4 className="text-lg font-medium text-gray-900">{title}</h4>
        <Button
          variant="outline"
          size="icon"
          className="shadow-none"
          onClick={() => setShowSearch(!showSearch)}
        >
          <SearchIcon className="h-4 w-4" />
          <p className="sr-only">Search</p>
        </Button>
      </div>
      <div className="-m-[1px] mt-0 flex h-72 flex-col rounded-md border border-gray-200 pb-4">
        {showSearch && (
          <div className="-mb-4 p-4">
            <Input
              placeholder={placeholder || "Search"}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10"
            />
          </div>
        )}
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto">
          {filteredUsernames.map((user, index) => (
            <div
              key={index}
              className={cn(
                "group mx-4 flex cursor-default items-center gap-2 rounded-md transition-all duration-300 ease-in-out hover:scale-[1.02]",
                index === 0 && "mt-4",
                index === filteredUsernames.length - 1 && "mb-1"
              )}
            >
              <div className="relative h-8 w-8 overflow-hidden rounded-full shadow-xs transition-all duration-500 ease-in-out group-hover:scale-105">
                <Image
                  src={user.profilePicture}
                  alt={user.username}
                  fill
                  className="rounded-full"
                />
              </div>
              <p className="text-base text-gray-900">@{user.username}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// <div
//   key={index}
//   className={cn(
//     "group mx-4 flex cursor-default items-center gap-2 rounded-md border border-gray-200 p-2 transition-all duration-300 ease-in-out hover:scale-[1.02]",
//     index === 0 && "mt-1",
//     index === filteredUsernames.length - 1 && "mb-1"
//   )}
// >
//   <div className="relative h-8 w-8 overflow-hidden rounded-full border shadow-xs transition-all duration-500 ease-in-out group-hover:scale-105">
//     <Image
//       src={user.profilePicture}
//       alt={user.username}
//       fill
//       className="rounded-full"
//     />
//   </div>
//   <p className="text-base text-gray-900">@{user.username}</p>
// </div>
