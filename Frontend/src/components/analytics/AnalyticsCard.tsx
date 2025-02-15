"use client"

import { useState } from "react"

interface Params {
  title: string
}

export default function AnalyticsCard({ title }: Params) {
  const [currentlyHoveredValue, setCurrentlyHoveredValue] = useState(0)

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg">
      <h2 className="font-medium px-4 py-2">{title}</h2>

      <div className="bg-background h-32 p-4 rounded-lg border-t border-gray-200">
        Chart coming soon
      </div>
    </div>
  )
}
