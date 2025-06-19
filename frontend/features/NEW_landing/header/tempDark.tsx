"use client"
import { Button } from "@/components/ui/button"
import React from "react"

export default function TempDark() {
  const setDark = () => {
    document.documentElement.classList.add("changing-color-override")
    document.documentElement.classList.toggle("dark")
    setTimeout(() => {
      document.documentElement.classList.remove("changing-color-override")
    }, 500)
  }

  return <Button onClick={setDark}>Change mode</Button>
}
