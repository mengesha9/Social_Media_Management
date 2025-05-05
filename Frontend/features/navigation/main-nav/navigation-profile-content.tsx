"use client"

import { createClient } from "@/lib/supabase/client"
import { UserInfo } from "@/types/user"
import { ChevronsUpDown, LogOutIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { NavigationLink } from "./navigation-links"

type ProfileContentProps = {
  user: UserInfo
}

/**
 * Main profile component that shows user info and handles dropdown
 */
export function NavigationProfileContent({ user }: ProfileContentProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Close dropdown when clicking outside
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  return (
    <div className="flex flex-col gap-2" ref={dropdownRef}>
      {isDropdownOpen && <ProfileDropdown />}
      <ProfileButton
        user={user}
        isOpen={isDropdownOpen}
        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
      />
    </div>
  )
}

type ProfileButtonProps = {
  user: UserInfo
  isOpen: boolean
  onClick: () => void
}

/**
 * Button that displays user info and toggles the profile dropdown
 */
function ProfileButton({ user, onClick }: ProfileButtonProps) {
  return (
    <button
      className="group bg-background text-foreground mb-4 flex cursor-pointer flex-row items-center justify-between gap-1 rounded-md border p-1.5 transition-all duration-300 ease-in-out hover:shadow-xs xl:gap-2 xl:p-2"
      onClick={onClick}
    >
      <div className="flex flex-row items-center gap-1 xl:gap-2">
        <ProfileAvatar fullName={user.fullName} />
        <div className="ml-1 flex flex-col items-start lg:ml-0">
          <div className="text-accent-foreground line-clamp-1 text-sm font-medium">
            {user.fullName}
          </div>
          <div className="text-muted-foreground text-xs">{user.email}</div>
        </div>
      </div>
      <div className="flex h-full flex-shrink-0 items-start justify-center pt-1">
        <ChevronsUpDown className="text-muted-foreground group-hover:text-foreground h-4 w-4" />
      </div>
    </button>
  )
}

type ProfileAvatarProps = {
  fullName: string
}

/**
 * Profile avatar component that shows user initials
 */
function ProfileAvatar({ fullName }: ProfileAvatarProps) {
  return (
    <div className="bg-background-secondary border-border-secondary hidden h-10 w-10 items-center justify-center rounded-full border lg:flex">
      <ProfileInitials fullName={fullName} />
    </div>
  )
}

/**
 * Component that displays user initials
 */
function ProfileInitials({ fullName }: ProfileAvatarProps) {
  const initials = fullName
    .split(" ")
    .map((name) => name[0])
    .join("")

  return (
    <div className="text-foreground-secondary text-xs font-medium lg:text-sm">
      {initials}
    </div>
  )
}

/**
 * Dropdown menu that appears when profile button is clicked
 */
function ProfileDropdown() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const handleSignOut = async () => {
    setIsLoading(true)
    const client = createClient()
    await client.auth.signOut()
    router.push("/accounts/sign-in")
  }

  return (
    <div className="bg-background flex flex-col gap-1 rounded-md border p-1">
      {/* <ThemeModeToggle setIsDropdownOpen={setIsDropdownOpen} />
      <Separator /> */}
      <NavigationLink
        link={{
          label: isLoading ? "Signing Out..." : "Sign Out",
          icon: LogOutIcon,
          blank: false,
        }}
        onClick={handleSignOut}
        className="flex-row-reverse justify-between text-sm"
        iconSize="sm"
        variant="dangerous"
      />
    </div>
  )
}

// type ThemeModeToggleProps = {
//   setIsDropdownOpen: (isOpen: boolean) => void
// }

/**
 * Toggle for switching between light and dark mode
 */
// function ThemeModeToggle({ setIsDropdownOpen }: ThemeModeToggleProps) {
//   const [isDarkMode, setIsDarkMode] = useState(false)

//   useEffect(() => {
//     const theme = localStorage.getItem("theme")
//     if (theme === "dark") {
//       setIsDarkMode(true)
//     }
//   }, [])

//   const handleChangeLightMode = () => {
//     document.documentElement.classList.toggle("dark")
//     localStorage.setItem(
//       "theme",
//       document.documentElement.classList.contains("dark") ? "dark" : "light"
//     )
//     setIsDarkMode(document.documentElement.classList.contains("dark"))
//     setIsDropdownOpen(false)
//   }

//   return (
//     <NavigationLink
//       link={{
//         label: isDarkMode ? "Light Mode" : "Dark Mode",
//         icon: isDarkMode ? SunIcon : MoonIcon,
//         blank: false,
//       }}
//       onClick={handleChangeLightMode}
//       reverse={true}
//       iconSize="sm"
//     />
//   )
// }
