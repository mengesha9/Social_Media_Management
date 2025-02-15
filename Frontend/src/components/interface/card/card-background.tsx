import React from "react"

import { cn } from "@/lib/utils"

const CardBackground = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => {
  return (
    <div
      className={cn(
        "flex flex-col border border-gray-200 rounded-lg bg-gray-50",
        className
      )}
    >
      {children}
    </div>
  )
}

export default CardBackground
