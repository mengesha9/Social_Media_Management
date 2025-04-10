"use client"

import { Separator } from "@/components/ui/separator"
import { UserInfo } from "@/types/user"
import { ChevronsUpDown, LogOutIcon, MoonIcon, SunIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { NavigationLink } from "./navigation-links"

export function NavigationProfileContent({ user }: { user: UserInfo }) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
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
      {isDropdownOpen && (
        <NavigationProfileDropdown
          setIsDropdownOpen={setIsDropdownOpen}
          user={user}
        />
      )}
      <button
        className="group mb-12 flex cursor-pointer flex-row items-center justify-between gap-2 rounded-md border border-gray-200 bg-white p-2 text-gray-800 transition-all duration-300 ease-in-out hover:shadow-xs"
        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
      >
        <div className="flex flex-row items-center gap-2">
          <Avatar fullName={user.fullName} />
          <div className="flex flex-col items-start">
            <div className="text-sm font-medium text-gray-800">
              {user.fullName}
            </div>
            <div className="text-xs text-gray-500">{user.email}</div>
          </div>
        </div>
        <div className="flex h-full items-start justify-center pt-1">
          <ChevronsUpDown className="h-4 w-4 text-gray-500 group-hover:text-gray-800" />
        </div>
      </button>
    </div>
  )
}

const Avatar = ({ fullName }: { fullName: string }) => {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100">
      <Initials fullName={fullName} />
    </div>
  )
}

const Initials = ({ fullName }: { fullName: string }) => {
  return (
    <div className="text-sm font-medium text-gray-800">
      {fullName
        .split(" ")
        .map((name) => name[0])
        .join("")}
    </div>
  )
}

const NavigationProfileDropdown = ({
  setIsDropdownOpen,
  user,
}: {
  setIsDropdownOpen: (isDropdownOpen: boolean) => void
  user: UserInfo
}) => {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-gray-200 bg-white p-1">
      <NavigationLightModeToggle setIsDropdownOpen={setIsDropdownOpen} />
      <Separator />
      <NavigationLink
        link={{
          label: "Sign Out",
          icon: LogOutIcon,
          blank: false,
        }}
        onClick={() => {}}
        className="flex-row-reverse justify-between text-sm"
        iconSize="sm"
        variant="dangerous"
      />
    </div>
  )
}

const NavigationLightModeToggle = ({
  setIsDropdownOpen,
}: {
  setIsDropdownOpen: (isDropdownOpen: boolean) => void
}) => {
  const [isDarkMode, setIsDarkMode] = useState(false)

  useEffect(() => {
    const theme = localStorage.getItem("theme")
    if (theme === "dark") {
      setIsDarkMode(true)
    }
  }, [])

  const handleChangeLightMode = () => {
    document.documentElement.classList.toggle("dark")
    localStorage.setItem(
      "theme",
      document.documentElement.classList.contains("dark") ? "dark" : "light"
    )
    setIsDarkMode(document.documentElement.classList.contains("dark"))
    setIsDropdownOpen(false)
  }

  return (
    <NavigationLink
      link={{
        label: isDarkMode ? "Light Mode" : "Dark Mode",
        icon: isDarkMode ? SunIcon : MoonIcon,
        blank: false,
      }}
      onClick={handleChangeLightMode}
      reverse={true}
      iconSize="sm"
    />
  )
}
