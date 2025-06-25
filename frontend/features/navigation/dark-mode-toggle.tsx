"use client"
import React, { useEffect, useState } from "react"
import { MoonIcon, SettingsIcon, SunIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export default function DarkModeToggle({
  size = "icon",
  className,
}: {
  size?: "icon" | "button"
  className?: string
}) {
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system")

  useEffect(() => {
    const theme = localStorage.getItem("theme")
    if (theme) {
      setTheme(theme as "light" | "dark" | "system")
    }
  }, [])

  const handleSetTheme = (theme: "light" | "dark" | "system") => {
    document.body.classList.add("changing-color-override")
    if (theme !== "system") {
      if (theme === "light") {
        document.documentElement.classList.remove("dark")
      } else {
        document.documentElement.classList.add("dark")
      }
    } else {
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        document.documentElement.classList.add("dark")
      } else {
        document.documentElement.classList.remove("dark")
      }
    }
    localStorage.setItem("theme", theme)
    setTheme(theme)
    setTimeout(() => {
      document.body.classList.remove("changing-color-override")
    }, 250)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {size === "icon" && (
          <Button variant="outline" size="icon" className={className}>
            {theme === "light" ? (
              <MoonIcon className="size-4" />
            ) : (
              <SunIcon className="size-4" />
            )}
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onClick={() => handleSetTheme("light")}>
          <span className="flex flex-grow items-center gap-2 text-sm">
            <SunIcon className="size-3.5" />
            Light
            <div
              className={`ml-auto size-1.5 rounded-full ${
                theme === "light" ? "bg-foreground" : "bg-transparent"
              }`}
            />
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleSetTheme("dark")}>
          <span className="flex flex-grow items-center gap-2 text-sm">
            <MoonIcon className="size-3.5" />
            Dark
            <div
              className={`ml-auto size-1.5 rounded-full ${
                theme === "dark" ? "bg-foreground" : "bg-transparent"
              }`}
            />
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleSetTheme("system")}>
          <span className="flex flex-grow items-center gap-2 text-sm">
            <SettingsIcon className="size-3.5" />
            System
            <div
              className={`ml-auto size-1.5 rounded-full ${
                theme === "system" ? "bg-foreground" : "bg-transparent"
              }`}
            />
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
