import { cn } from "@/utils/ui/utils"

export function SectionCard({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "bg-card text-card-foreground flex flex-col gap-4 rounded-md border p-4",
        className
      )}
    >
      {children}
    </div>
  )
}
