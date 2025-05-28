"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/utils/ui/utils"
import { GlobeIcon, MapPinIcon, SearchIcon, XIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useState } from "react"

export type feedItem = {
  username: string
  profilePicture: string
  name: string
  bio: string
  location: string
  website: string
  followers: number
  following: number
  posts: number
}

interface FeedSearchCardProps {
  title: string
  placeholder?: string
  users: feedItem[]
}

export default function FeedSearchCard({
  title,
  placeholder,
  users,
}: FeedSearchCardProps) {
  const [showSearch, setShowSearch] = useState(true)
  const [search, setSearch] = useState("")
  const [mode, setMode] = useState<"list" | "profile">("list")
  const [selectedUser, setSelectedUser] = useState<feedItem | null>(null)

  const filteredUsernames = users.filter((user) =>
    user.username.toLowerCase().includes(search.toLowerCase())
  )

  const handleModeChange = (mode: "list" | "profile") => {
    setMode(mode)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border border-gray-200">
      <div className="flex flex-shrink-0 items-center justify-between p-4">
        <h4 className="text-lg font-medium text-gray-900">{title}</h4>
        {mode === "list" && (
          <Button
            variant="outline"
            size="icon"
            className="shadow-none"
            onClick={() => setShowSearch(!showSearch)}
          >
            <SearchIcon className="h-4 w-4" />
            <p className="sr-only">Search</p>
          </Button>
        )}
        {mode === "profile" && (
          <Button
            variant="outline"
            size="icon"
            className="shadow-none"
            onClick={() => handleModeChange("list")}
          >
            <XIcon className="h-4 w-4" />
            <p className="sr-only">Close</p>
          </Button>
        )}
      </div>
      <div className="-m-[1px] mt-0 flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-gray-200 pb-4">
        {mode === "list" && (
          <div className="flex min-h-0 flex-1 flex-col">
            {showSearch && (
              <div className="flex-shrink-0 p-4">
                <Input
                  placeholder={placeholder || "Search"}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-10"
                />
              </div>
            )}
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4">
              {filteredUsernames.map((user, index) => (
                <button
                  key={index}
                  className={cn(
                    "group flex flex-shrink-0 cursor-pointer items-center gap-2 rounded-md border border-gray-200 p-2 transition-all duration-300 ease-in-out hover:scale-[1.02]",
                    index === 0 && !showSearch && "mt-4",
                    index === filteredUsernames.length - 1 && "mb-1"
                  )}
                  onClick={() => {
                    setSelectedUser(user)
                    handleModeChange("profile")
                  }}
                >
                  <div className="relative h-8 w-8 flex-shrink-0 overflow-hidden rounded-full border shadow-xs transition-all duration-500 ease-in-out group-hover:scale-105">
                    <Image
                      src={user.profilePicture}
                      alt={user.username}
                      fill
                      className="rounded-full"
                    />
                  </div>
                  <p className="text-base text-gray-900">@{user.username}</p>
                </button>
              ))}
            </div>
          </div>
        )}
        {mode === "profile" && selectedUser && (
          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
            <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-full border shadow-xs transition-all duration-500 ease-in-out group-hover:scale-105">
              <Image
                src={selectedUser.profilePicture}
                alt={selectedUser.username}
                fill
                className="rounded-full"
              />
            </div>
            <div className="flex flex-col">
              <h4 className="text-xl font-medium text-gray-900">
                {selectedUser.name}
              </h4>
              <p className="text-sm text-gray-500">@{selectedUser.username}</p>
            </div>
            <div className="line-clamp-1">
              <p className="text-base text-gray-900">{selectedUser.bio}</p>
            </div>
            <div className="flex items-center gap-2">
              <MapPinIcon className="h-4 w-4 flex-shrink-0 text-gray-500" />
              <p className="text-base text-gray-900">{selectedUser.location}</p>
            </div>
            <div className="flex items-center gap-2">
              <GlobeIcon className="h-4 w-4 flex-shrink-0 text-gray-500" />
              <Link
                href={selectedUser.website}
                className="text-base text-gray-900 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                {selectedUser.website}
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <p className="text-base font-medium text-gray-900">
                  {selectedUser.following}
                </p>
                <p className="text-base text-gray-900">Following</p>
              </div>
              <div className="flex items-center gap-1">
                <p className="text-base font-medium text-gray-900">
                  {selectedUser.followers}
                </p>
                <p className="text-base text-gray-900">Followers</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
