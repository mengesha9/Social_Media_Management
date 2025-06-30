import { cn } from "@/utils/ui/utils"

function Skeleton({
  className,
  mode = "light",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { mode?: "light" | "dark" }) {
  return (
    <div
      className={cn(
        "rounded-md",
        mode === "dark" ? "bg-muted-less" : "bg-muted",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }

// bg-gray-200/30
