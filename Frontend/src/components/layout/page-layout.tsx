import React from "react"

import { cn } from "@/lib/utils"

interface PageLayoutProps {
  children: React.ReactNode
  gap?: "xs" | "sm" | "md" | "lg" | "none"
  paddingBottom?: "sm" | "md" | "lg" | "none"
  paddingTop?: "lg" | "default" | "none"
}

const PageLayout = ({
  children,
  gap = "none",
  paddingBottom = "none",
  paddingTop = "default",
}: PageLayoutProps) => {
  const gapClasses = {
    none: "",
    xs: "gap-3",
    sm: "gap-6",
    md: "gap-8",
    lg: "gap-10",
  }

  const paddingBottomClasses = {
    none: "",
    sm: "pb-6",
    md: "pb-8",
    lg: "pb-32",
  }

  const paddingTopClasses = {
    lg: "pt-12",
    default: "pt-6",
    none: "",
  }

  const gapClass = gapClasses[gap]
  const paddingBottomClass = paddingBottomClasses[paddingBottom]
  const paddingTopClass = paddingTopClasses[paddingTop]

  return (
    <div
      className={cn(
        "flex flex-col h-full",
        gapClass,
        paddingBottomClass,
        paddingTopClass
      )}
    >
      {children}
    </div>
  )
}

export default PageLayout
