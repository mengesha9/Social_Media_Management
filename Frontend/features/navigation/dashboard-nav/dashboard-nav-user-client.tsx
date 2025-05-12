"use client"
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DropdownMenu } from "@/components/ui/dropdown-menu"
import { UserInfo } from "@/types/user"
import { ChevronsUpDown, LockIcon, NewspaperIcon, UserIcon } from "lucide-react"
import DashboardNavUserSignOut from "./dashboard-nav-user-sign-out"
import Link from "next/link"
import { MoonIcon, SunIcon } from "@heroicons/react/24/outline"
import { useEffect, useState } from "react"

interface DashboardNavUserClientProps {
  user: UserInfo
}

export default function DashboardNavUserClient({
  user,
}: DashboardNavUserClientProps) {
  const [isDarkMode, setIsDarkMode] = useState(false)

  useEffect(() => {
    const theme = localStorage.getItem("theme")
    if (theme === "dark") {
      setIsDarkMode(true)
    }
  }, [])

  const initials = user.fullName
    .split(" ")
    .map((name: string) => name[0])
    .join("")

  const handleChangeLightMode = () => {
    document.documentElement.classList.toggle("dark")
    localStorage.setItem(
      "theme",
      document.documentElement.classList.contains("dark") ? "dark" : "light"
    )
    setIsDarkMode(document.documentElement.classList.contains("dark"))
  }

  return (
    <div className="relative w-full">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <div className="hover:bg-popover data-[state=open]:bg-popover mb-4 flex cursor-pointer flex-row items-center justify-between rounded-md border p-2">
            <div className="flex flex-row items-center gap-2">
              <div className="bg-muted flex h-10 w-10 items-center justify-center rounded-full">
                <span className="text-muted-foreground text-sm font-medium">
                  {initials}
                </span>
              </div>
              <div className="flex flex-col items-start">
                <span className="text-sm font-medium">{user.fullName}</span>
                <span className="text-muted-foreground text-xs">
                  {user.email}
                </span>
              </div>
            </div>
            <ChevronsUpDown className="text-muted-foreground mr-2 h-4 w-4" />
          </div>
        </DropdownMenuTrigger>

        <DropdownMenuContent className="w-49.5 2xl:w-70.5">
          <DropdownMenuItem asChild>
            {isDarkMode ? (
              <button
                onClick={() => handleChangeLightMode()}
                className="flex w-full cursor-pointer items-center justify-between rounded border border-gray-700 bg-gray-800 px-3 py-2 text-sm transition-colors duration-75 hover:!border-gray-600 hover:!bg-gray-700"
              >
                Light mode <SunIcon className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={() => handleChangeLightMode()}
                className="flex w-full cursor-pointer items-center justify-between rounded border border-gray-300 bg-gray-200 px-3 py-2 text-sm transition-colors duration-75 hover:!border-gray-400 hover:!bg-gray-300"
              >
                Dark mode <MoonIcon className="h-4 w-4" />
              </button>
            )}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link
              href="/dashboard/settings?tab=account"
              className="flex w-full cursor-pointer items-center justify-between rounded px-3 py-2 text-sm transition-colors duration-75"
            >
              Account <UserIcon className="h-4 w-4" />
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link
              href="/dashboard/settings?tab=subscription"
              className="flex w-full cursor-pointer items-center justify-between rounded px-3 py-2 text-sm transition-colors duration-75"
            >
              Subscription <NewspaperIcon className="h-4 w-4" />
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link
              href="/dashboard/settings?tab=security"
              className="flex w-full cursor-pointer items-center justify-between rounded px-3 py-2 text-sm transition-colors duration-75"
            >
              Security <LockIcon className="h-4 w-4" />
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <DashboardNavUserSignOut />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
