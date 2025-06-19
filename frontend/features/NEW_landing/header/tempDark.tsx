"use client"
import { Button } from "@/components/ui/button"
import React from "react"

export default function TempDark() {
  const setDark = () => {
    document.body.classList.add("changing-color-override")
    document.documentElement.classList.toggle("dark")
    setTimeout(() => {
      document.body.classList.remove("changing-color-override")
    }, 350)
  }

  return <Button onClick={setDark}>Change mode</Button>
}
