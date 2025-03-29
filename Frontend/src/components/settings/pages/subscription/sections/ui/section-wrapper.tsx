import { cn } from "@/lib/utils"

export default function SectionWrapper({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 rounded-md border border-gray-200",
        className
      )}
    >
      {children}
    </div>
  )
}
