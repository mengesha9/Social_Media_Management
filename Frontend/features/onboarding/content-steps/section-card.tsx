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
        "flex flex-col gap-4 rounded-md border border-gray-200 bg-white p-4",
        className
      )}
    >
      {children}
    </div>
  )
}
