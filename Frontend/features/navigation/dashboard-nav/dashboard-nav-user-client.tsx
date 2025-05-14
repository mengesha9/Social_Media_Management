"use client"
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DropdownMenu } from "@/components/ui/dropdown-menu"
import { UserInfo } from "@/types/user"
import { ChevronsUpDown } from "lucide-react"
import DashboardNavUserSignOut from "./dashboard-nav-user-sign-out"

interface DashboardNavUserClientProps {
  user: UserInfo
}

export default function DashboardNavUserClient({
  user,
}: DashboardNavUserClientProps) {
  const initials = user.fullName
    .split(" ")
    .map((name: string) => name[0])
    .join("")

  return (
    <div className="relative w-full">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <div className="hover:bg-popover data-[state=open]:bg-popover bg-background-elevated flex cursor-pointer flex-row items-center justify-between overflow-hidden rounded-md border p-1.5 xl:p-2">
            <div className="flex flex-row items-center gap-1.5 xl:gap-2">
              <div className="bg-muted flex h-9 w-9 items-center justify-center rounded-full max-lg:hidden xl:h-10 xl:w-10">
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
            <ChevronsUpDown className="text-muted-foreground h-4 w-4 flex-shrink-0 xl:mr-2" />
          </div>
        </DropdownMenuTrigger>

        <DropdownMenuContent className="dropdown-content-width-full">
          <DropdownMenuItem asChild>
            <DashboardNavUserSignOut />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
