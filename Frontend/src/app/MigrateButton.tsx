"use client"

import React from "react"
import { randomAction } from "@/random-action"

export default function MigrateButton() {
  const handleMigrate = async () => {
    const templates = await randomAction()
    console.log(templates)
  }
  return (
    <button
      className="text-red-500 bg-red-900 p-8 rounded-full absolute z-50 top-20 left-20"
      onClick={handleMigrate}
    >
      Migrate Now!!!!
    </button>
  )
}
