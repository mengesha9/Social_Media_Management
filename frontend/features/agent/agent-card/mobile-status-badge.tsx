import { Loader2Icon } from "lucide-react"
import React from "react"

export default function MobileStatusBadge({
  status,
}: {
  status: "running" | "stopped" | "starting"
}) {
  switch (status) {
    case "starting":
      return (
        <Loader2Icon className="text-muted-foreground size-3 animate-spin border border-transparent" />
      )
    case "running":
      return (
        <div className="bg-success-background border-success-border size-3 rounded-full border" />
      )
    case "stopped":
      return (
        <div className="bg-destructive-background border-destructive-border size-3 rounded-full border" />
      )
    default:
      return null
  }
}
