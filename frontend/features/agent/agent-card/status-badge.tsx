import { PlayIcon, StopIcon } from "@heroicons/react/24/outline"
import { Loader2 } from "lucide-react"
import React from "react"

export default function StatusBadge({ status }: { status: "running" | "stopped" | "starting" }) {
  return (
    <span
      className={` ${status === "starting" && "text-muted-foreground bg-secondary"} ${status === "running" && "text-success bg-success-background border-success-border"} ${status === "stopped" && "text-destructive bg-destructive-background border-destructive-border"} flex w-fit items-center gap-1 rounded-sm border px-1.25 py-0.5 text-xs md:rounded-md xl:px-1.75 xl:py-0.75`}
    >
      {status === "starting" && (
        <>
          Loading <Loader2 className="h-3.5 w-3.5 animate-spin" />
        </>
      )}
      {status === "running" && (
        <>
          Running <PlayIcon className="h-3.5 w-3.5" />
        </>
      )}
      {status === "stopped" && (
        <>
          Stopped <StopIcon className="h-3.5 w-3.5" />
        </>
      )}
    </span>
  )
}
