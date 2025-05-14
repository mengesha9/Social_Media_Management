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
      className={`max-md:animate-pop-up-in hover:bg-accent relative cursor-pointer overflow-hidden rounded-md border p-2 transition-colors duration-75`}
    >
      <div className="pointer-events-none h-4 w-4 opacity-0 select-none" />
      <SunIcon
        className={`${isDarkMode ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"} absolute top-2 left-2 h-4 w-4 transition-all duration-300`}
      />

      <MoonIcon
        className={`${isDarkMode ? "-translate-y-4 opacity-0" : "translate-y-0 opacity-100"} absolute top-2 right-2 h-4 w-4 transition-all duration-300`}
      />
    </button>
  )
}
