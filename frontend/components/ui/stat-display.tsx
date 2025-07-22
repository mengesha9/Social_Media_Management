import { LucideIcon } from "lucide-react"
import { cn } from "@/utils/ui/utils"

interface StatDisplayProps {
  icon: LucideIcon
  label: string
  value: number | string
  size?: "small" | "large"
  className?: string
}

export function StatDisplay({ 
  icon: Icon, 
  label, 
  value, 
  size = "small",
  className 
}: StatDisplayProps) {
  const isLarge = size === "large"
  
  return (
    <div className={cn(
      "flex",
      isLarge ? "flex-col items-center" : "flex-row items-end",
      "text-muted-foreground",
      className
    )}>
      <div className={cn(
        "flex items-end",
        isLarge ? "flex-col items-center gap-2" : "-space-x-4 sm:-space-x-6"
      )}>
        <div className={cn(
          "flex flex-col",
          isLarge ? "items-center" : "items-start",
          "w-10 sm:w-12"
        )}>
          <Icon className="h-4 sm:h-5 w-4 sm:w-5 text-muted-foreground" />
          <span className={cn(
            "text-muted-foreground mt-0.5 sm:mt-1 whitespace-nowrap",
            isLarge ? "text-xs" : "text-xs sm:text-sm"
          )}>{label}</span>
        </div>
        <span className={cn(
          "font-light leading-none",
          isLarge ? "text-3xl sm:text-4xl" : "text-3xl sm:text-5xl",
          isLarge ? "" : "mb-2 sm:mb-4",
          "w-12 sm:w-16"
        )}>
          {value}
        </span>
      </div>
    </div>
  )
}