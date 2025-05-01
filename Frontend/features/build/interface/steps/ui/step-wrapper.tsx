import { cn } from "@/utils/ui/utils"

export default function StepWrapper({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("col-span-9 flex flex-col gap-4", className)}>
      {children}
    </div>
  )
}

export function StepWrapperInner({
  children,
  type = "form",
}: {
  children: React.ReactNode
  type?: "wrapper" | "form"
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 rounded-md border border-gray-200 p-5",
        type === "wrapper" && "pb-6"
      )}
    >
      {children}
    </div>
  )
}
