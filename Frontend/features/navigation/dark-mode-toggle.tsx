"use client"
import React, { useEffect, useState } from "react"
import { MoonIcon, SunIcon } from "lucide-react"

export default function DarkModeToggle() {
  const [isDarkMode, setIsDarkMode] = useState(false)

  useEffect(() => {
    const theme = localStorage.getItem("theme")
    if (theme === "dark") {
      setIsDarkMode(true)
    }
  }, [])

  const handleDarkModeToggle = () => {
    document.documentElement.classList.toggle("dark")
    localStorage.setItem(
      "theme",
      document.documentElement.classList.contains("dark") ? "dark" : "light"
    )
    setIsDarkMode(document.documentElement.classList.contains("dark"))
  }

  return (
    <button
      onClick={handleDarkModeToggle}
      style={{
        animationDelay: "0.32s",
      }}
      className={`max-md:animate-pop-up-in hover:bg-accent bg-background relative cursor-pointer overflow-hidden rounded-md border p-2 transition-colors duration-75`}
    >
      <div className="relative h-4 w-4">
        <SunIcon
          className={`${!isDarkMode ? "opacity-100" : "opacity-0"} absolute inset-0 h-4 w-4 transition-opacity duration-300`}
        />
        <MoonIcon
          className={`${isDarkMode ? "opacity-100" : "opacity-0"} absolute inset-0 h-4 w-4 transition-opacity duration-300`}
        />
      </div>
    </button>
  )
}
