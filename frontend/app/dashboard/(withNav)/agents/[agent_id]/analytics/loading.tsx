import { Loader2 } from "lucide-react"
import React from "react"

export default function loading() {
  return (
    <div className="flex w-full items-center justify-center py-12">
      <Loader2 className="size-12 animate-spin" />
    </div>
  )
}
