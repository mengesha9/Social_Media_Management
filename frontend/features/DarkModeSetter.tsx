"use client"
import React, { useEffect } from "react"

export default function DarkModeSetter() {
  useEffect(() => {
    const theme = localStorage.getItem("theme")
    if (theme === "dark") {
      document.documentElement.classList.add("dark")
    }
  }, [])
  return <></>
}
