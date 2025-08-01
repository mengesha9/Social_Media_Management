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
      isLarge ? "flex-col items-center" : "flex-row items-center",
      "text-muted-foreground",
      className
    )}>
      <div className={cn(
        "flex items-center gap-3",
        isLarge ? "flex-col gap-2" : "flex-row"
      )}>
        <div className={cn(
          "flex flex-col",
          isLarge ? "items-center" : "items-start",
          "flex-shrink-0"
        )}>
          <Icon className="h-4 sm:h-5 w-4 sm:w-5 text-muted-foreground" />
          <span className={cn(
            "text-muted-foreground mt-0.5 sm:mt-1 whitespace-nowrap",
            isLarge ? "text-xs" : "text-xs sm:text-sm"
          )}>{label}</span>
        </div>
        <span className={cn(
          "font-light leading-none tabular-nums",
          isLarge ? "text-3xl sm:text-4xl" : "text-2xl sm:text-4xl",
          "min-w-0"
        )}>
          {value}
        </span>
      </div>
    </div>
  )
}