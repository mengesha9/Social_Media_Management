"use client"
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DropdownMenu } from "@/components/ui/dropdown-menu"
import { UserInfo } from "@/types/user"
import { ChevronsUpDown, InfoIcon, XIcon } from "lucide-react"
import DashboardNavUserSignOut from "./dashboard-nav-user-sign-out"
import Link from "next/link"
import { MoonIcon, SunIcon } from "@heroicons/react/24/outline"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { toast } from "@/utils/toast"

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

  const handleTestToast = (
    variant: "default" | "error" | "warning" | "success"
  ) => {
    if (variant === "default") {
      toast({
        title: "Test toast",
        description: "This is a test toast",
        button: {
          label: (
            <>
              <XIcon />
              Test
            </>
          ),
          onClick: async (id: string | number) => {
            console.log(id)
            await new Promise((resolve) => setTimeout(resolve, 1000))
            toast.dismiss(id)
          },
        },
      })
    } else if (variant === "error") {
      toast({
        title: "Test toast",
        description: "This is a test toast",
        variant: "error",
      })
    } else if (variant === "warning") {
      toast({
        title: "Test toast",
        description: "This is a test toast",
        variant: "warning",
      })
    } else if (variant === "success") {
      toast({
        title: "Test toast",
        description: "This is a test toast",
        variant: "success",
      })
    }
  }

  return (
    <div className="relative w-full">
      <div className="grid grid-cols-2 grid-rows-3 gap-2">
        <Button onClick={() => handleTestToast("default")}>Async toast</Button>
        <Button onClick={() => handleTestToast("error")}>Error</Button>
        <Button onClick={() => handleTestToast("warning")}>Warning</Button>
        <Button onClick={() => handleTestToast("success")}>Success</Button>
      </div>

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

        <DropdownMenuContent className="dropdown-content-width-full">
          <DropdownMenuItem asChild>
            <DarkModeToggle />
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link
              href="/faq"
              className="hover:bg-accent flex w-full cursor-pointer items-center justify-between rounded border border-transparent px-3 py-2 text-sm transition-colors duration-75"
            >
              FAQ
              <InfoIcon className="h-4 w-4" />
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <DashboardNavUserSignOut />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

const DarkModeToggle = () => {
  const [isDarkMode, setIsDarkMode] = useState(
    localStorage.getItem("theme") === "dark"
  )

  // useEffect(() => {
  //   // if for some reason the browser hasnt mounted yet,
  //   const theme = localStorage.getItem("theme")
  //   if (theme === "dark") {
  //     setIsDarkMode(true)
  //   }
  // }, [])

  const handleChangeLightMode = () => {
    document.documentElement.classList.toggle("dark")
    localStorage.setItem(
      "theme",
      document.documentElement.classList.contains("dark") ? "dark" : "light"
    )
    setIsDarkMode(document.documentElement.classList.contains("dark"))
  }

  return (
    <button
      onClick={() => handleChangeLightMode()}
      className="hover:bg-accent relative w-full cursor-pointer overflow-hidden rounded border border-transparent px-3 py-2 transition-colors duration-75"
    >
      <span className="pointer-events-none flex w-full items-center justify-between text-sm opacity-0 select-none">
        Light mode <SunIcon className="h-4 w-4" />
      </span>
      <span
        className={`${isDarkMode ? "translate-y-0" : "translate-y-8"} absolute top-2 left-3 flex w-[calc(100%-24px)] items-center justify-between text-sm transition-transform duration-400`}
      >
        Light mode <SunIcon className="h-4 w-4" />
      </span>
      <span
        className={`${!isDarkMode ? "translate-y-0" : "-translate-y-8"} absolute top-2 left-3 flex w-[calc(100%-24px)] items-center justify-between text-sm transition-transform duration-400`}
      >
        Dark mode <MoonIcon className="h-4 w-4" />
      </span>
    </button>
  )
}
