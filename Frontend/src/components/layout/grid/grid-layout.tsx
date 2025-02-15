import React from "react"

import { cn } from "@/lib/utils"

interface GridLayoutProps {
  children: React.ReactNode
  fullScreen?: boolean
  columns?: 1 | 2 | 3 | 4 | 5
  gap?: "none" | "sm" | "md" | "lg"
  className?: string
}

const GridLayout = ({
  children,
  fullScreen,
  columns = 4,
  gap = "none",
  className,
}: GridLayoutProps) => {
  const gridClasses = {
    1: "grid-cols-1",
    2: "grid-cols-2",
    3: "grid-cols-3",
    4: "grid-cols-4",
    5: "grid-cols-5",
  }

  const gapClasses = {
    none: "",
    sm: "gap-4",
    md: "gap-6",
    lg: "gap-8",
  }

  const gridClass = gridClasses[columns]
  const gapClass = gapClasses[gap]

  return (
    <div
      className={cn(
        "grid grid-cols-4",
        fullScreen ? "flex-1" : "",
        gridClass,
        gapClass,
        className
      )}
    >
      {children}
    </div>
  )
}

export default GridLayout
