import React from "react"
import { cn } from "@/lib/utils"
import { RocketLaunchIcon } from "@heroicons/react/24/outline"

type RunningState = "running" | "stopped" | "error" | "disabled"

type StatusBadgeProps = {
  status:
    | {
        runningState: RunningState
      }
    | RunningState
}

const StatusBadge = ({ status }: StatusBadgeProps) => {
  const colorClasses = {
    running: {
      badge: "bg-green-500/10 border-green-500/20",
      text: "text-green-500",
    },
    disabled: {
      badge: "bg-gray-500/10 border-gray-500/20",
      text: "text-gray-500",
    },
    stopped: {
      badge: "bg-yellow-500/10 border-yellow-500/20",
      text: "text-yellow-500",
    },
    error: {
      badge: "bg-red-500/10 border-red-500/20",
      text: "text-red-500",
    },
  } as const

  // Handle both string and object status
  const runningState = typeof status === "string" ? status : status.runningState
  const statusLabel =
    runningState.charAt(0).toUpperCase() + runningState.slice(1)
  const iconClasses = "w-3 h-3 stroke-2"
  const textClasses = "text-xs font-medium"

  let content
  if (runningState === "running") {
    content = (
      <>
        <RocketLaunchIcon
          className={cn(iconClasses, colorClasses.running.text)}
        />
        <span className={cn(textClasses, colorClasses.running.text)}>
          {statusLabel}
        </span>
      </>
    )
  } else if (runningState === "disabled") {
    content = (
      <>
        <div className="w-[6px] h-[6px] rounded-full bg-gray-500 mr-[1px]" />
        <span className={cn(textClasses, colorClasses.disabled.text)}>
          {statusLabel}
        </span>
      </>
    )
  } else if (runningState === "stopped") {
    content = (
      <>
        <div className="w-[6px] h-[6px] rounded-full bg-yellow-500 mr-[1px]" />
        <span className={cn(textClasses, colorClasses.stopped.text)}>
          {statusLabel}
        </span>
      </>
    )
  } else if (runningState === "error") {
    content = (
      <>
        <div className="w-[6px] h-[6px] rounded-full bg-red-500 mr-[1px]" />
        <span className={cn(textClasses, colorClasses.error.text)}>
          {statusLabel}
        </span>
      </>
    )
  } else {
    content = <></>
  }

  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-full w-fit px-3 pl-[10px] py-1 border",
        colorClasses[runningState].badge
      )}
    >
      {content}
    </div>
  )
}

export default StatusBadge
