"use client"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { createClient } from "@/lib/supabase/client"
import { UserInfo } from "@/types/user"
import {
  ChevronsUpDown,
  InfoIcon,
  Loader2,
  LogOutIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

export default function MobileUserItemClient({ user }: { user: UserInfo }) {
  const initials = user.fullName
    .split(" ")
    .map((name: string) => name[0])
    .join("")

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <div
          style={{
            animationDelay: "0.26s",
          }}
          className="animate-pop-up-in flex items-center justify-between rounded-md border p-2"
        >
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
      <DropdownMenuContent className="dropdown-content-width-full">
        <DropdownMenuItem asChild>
          <DashboardNavUserSignOut />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const DashboardNavUserSignOut = () => {
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()
  const router = useRouter()

  const handleSignOut = async () => {
    setIsLoading(true)
    await supabase.auth.signOut()
    router.refresh()
    setIsLoading(false)
  }

  return (
    <div
      onClick={handleSignOut}
      className={`${isLoading ? "bg-destructive-background" : ""} text-destructive flex w-full items-center justify-start gap-2 rounded px-3 py-2 text-sm`}
    >
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Signing Out
        </>
      ) : (
        <>
          <LogOutIcon className="h-4 w-4" />
          Sign Out
        </>
      )}
    </div>
  )
}
