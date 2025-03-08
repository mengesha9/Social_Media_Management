import React from "react"

import { cn } from "@/lib/utils"

import PageLayout from "@/components/layout/page-layout"

interface GridSectionProps {
  children: React.ReactNode
  columns?: 0 | 1 | 2 | 3 | 4
  className?: string
  gap?: "xs" | "sm" | "md" | "lg" | "none"
  paddingBottom?: "sm" | "md" | "lg" | "none"
  paddingTop?: "default" | "none"
  marginTop?: "none" | "sm"
  type?: "section" | "background-box"
  fullHeight?: boolean
}

const GridSection = ({
  children,
  columns = 3,
  className,
  gap = "none",
  paddingBottom = "none",
  paddingTop = "default",
  marginTop = "none",
  type = "section",
  fullHeight = false,
}: GridSectionProps) => {
  const marginTopClasses = {
    none: "",
    sm: "mt-6",
  }

  const columnClasses = {
    0: "hidden",
    1: "col-span-1",
    2: "col-span-2",
    3: "col-span-3",
    4: "col-span-4",
  }

  return (
    <div
      className={cn(
        columnClasses[columns],
        type === "background-box" &&
          "border border-gray-200 rounded-lg bg-gray-50",
        fullHeight ? "h-full" : "h-fit",
        marginTopClasses[marginTop],
        className
      )}
    >
      <PageLayout
        gap={gap}
        paddingBottom={type === "background-box" ? "sm" : paddingBottom}
        paddingTop={paddingTop}
      >
        {children}
      </PageLayout>
    </div>
  )
}

export default GridSection
