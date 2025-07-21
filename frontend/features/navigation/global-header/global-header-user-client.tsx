"use client"
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DropdownMenu } from "@/components/ui/dropdown-menu"
import { UserInfo } from "@/types/user"
import GlobalHeaderUserSignOut from "./global-header-user-sign-out"

interface GlobalHeaderUserClientProps {
  user: UserInfo
}

export default function GlobalHeaderUserClient({
  user,
}: GlobalHeaderUserClientProps) {
  const initials = user.fullName
    .split(" ")
    .map((name: string) => name[0])
    .join("")

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex h-10 w-10 items-center justify-center rounded-full bg-muted hover:bg-muted/80 transition-colors">
          <span className="text-muted-foreground text-sm font-medium">
            {initials}
          </span>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <div className="flex flex-col gap-1 p-2">
          <p className="text-sm font-medium">{user.fullName}</p>
          <p className="text-xs text-muted-foreground">{user.email}</p>
        </div>
        <DropdownMenuItem asChild>
          <GlobalHeaderUserSignOut />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}