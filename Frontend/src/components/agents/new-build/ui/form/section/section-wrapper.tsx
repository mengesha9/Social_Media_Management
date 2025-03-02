import { cn } from "@/lib/utils"

export default function SectionWrapper({
  children,
  className,
  gap = "sm",
}: {
  children: React.ReactNode
  className?: string
  gap?: "sm" | "md" | "lg"
}) {
  const gapClasses = {
    sm: "gap-6",
    md: "gap-8",
    lg: "gap-10",
  }

  return (
    <div
      className={cn(
        "bg-white flex flex-col border border-gray-200 rounded-md p-6",
        gapClasses[gap],
        className
      )}
    >
      {children}
    </div>
  )
}
