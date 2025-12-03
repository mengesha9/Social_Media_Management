import { cn } from "@/utils/ui/utils"
import { LucideIcon } from "lucide-react"

interface StatDisplayProps {
  icon?: LucideIcon
  label: string
  value: number | string
  size?: "small" | "large"
  className?: string
}

export function StatDisplay({
  icon: _Icon,
  label,
  value,
  size = "small",
  className,
}: StatDisplayProps) {
  const isLarge = size === "large"

  return (
    <div
      className={cn(
        "flex",
        isLarge ? "flex-col items-center" : "flex-row items-center",
        "text-muted-foreground",
        className,
      )}
    >
      <div className={cn("flex items-center gap-3", isLarge ? "flex-col gap-2" : "flex-row")}>
        <div
          className={cn("flex flex-col", isLarge ? "items-center" : "items-start", "flex-shrink-0")}
        >
          <span
            className={cn(
              "text-muted-foreground whitespace-nowrap",
              isLarge ? "text-xs" : "text-xs sm:text-sm",
            )}
          >
            {label}
          </span>
        </div>
        <span
          className={cn(
            "leading-none font-medium tabular-nums",
            isLarge ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl",
            "min-w-0",
          )}
        >
          {value}
        </span>
      </div>
    </div>
  )
}
