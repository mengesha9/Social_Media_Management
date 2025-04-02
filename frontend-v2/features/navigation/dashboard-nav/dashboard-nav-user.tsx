import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DropdownMenu } from "@/components/ui/dropdown-menu"
import { UserInfo } from "@/types/user"
import { ChevronsUpDown, LockIcon, NewspaperIcon, UserIcon } from "lucide-react"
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
          <div className="mb-4 flex flex-row items-center justify-between rounded-md border p-2">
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
            <span className="flex w-full cursor-pointer items-center justify-between rounded px-3 py-2 text-sm transition-colors duration-75">
              Account <UserIcon className="h-4 w-4" />
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <span className="flex w-full cursor-pointer items-center justify-between rounded px-3 py-2 text-sm transition-colors duration-75">
              Subscription <NewspaperIcon className="h-4 w-4" />
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <span className="flex w-full cursor-pointer items-center justify-between rounded px-3 py-2 text-sm transition-colors duration-75">
              Security <LockIcon className="h-4 w-4" />
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <DashboardNavUserSignOut />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
