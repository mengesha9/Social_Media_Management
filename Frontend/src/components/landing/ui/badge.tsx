import React from "react"

import { cn } from "@/lib/utils"

const Badge = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => {
  return (
    <div
      className={cn(
        "flex flex-row gap-2 items-center border border-gray-300 rounded-lg px-2 py-1",
        className
      )}
    >
      <div className="w-3 h-3 bg-[rgba(110,67,220,0.3)] rounded-full flex items-center justify-center">
        <div className="w-[6px] h-[6px] bg-[#6E43DC] rounded-full" />
      </div>
      <span className="text-xs font-medium text-gray-600">{children}</span>
    </div>
  )
}

export default Badge
