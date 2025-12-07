"use client"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoonIcon, SettingsIcon, SunIcon } from "lucide-react"
import { useEffect, useState } from "react"

export default function DarkModeToggle({
  size = "icon",
  className,
}: {
  size?: "icon" | "button"
  className?: string
}) {
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system")
  const [actualTheme, setActualTheme] = useState<"light" | "dark">("light")

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme")
    if (savedTheme) {
      setTheme(savedTheme as "light" | "dark" | "system")
    }

    // Update actual theme based on current state
    const updateActualTheme = () => {
      const isDark = document.documentElement.classList.contains("dark")
      setActualTheme(isDark ? "dark" : "light")
    }

    updateActualTheme()

    // Watch for changes to dark class
    const observer = new MutationObserver(updateActualTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })

    return () => observer.disconnect()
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
          <Button variant="outline" size="icon" className={className} aria-label="Toggle theme">
            {actualTheme === "light" ? (
              <SunIcon className="size-4" />
            ) : (
              <MoonIcon className="size-4" />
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
