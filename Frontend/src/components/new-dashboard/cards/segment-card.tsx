import { cn } from "@/lib/utils"

export default function SegmentCard({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border border-gray-200 rounded-md bg-white overflow-hidden",
        className
      )}
    >
      {children}
    </div>
  )
}
