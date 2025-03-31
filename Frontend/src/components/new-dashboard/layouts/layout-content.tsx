import { cn } from "@/lib/utils"

export default function LayoutContent({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className="grid grid-cols-12 gap-5 pb-12">{children}</div>
}

export function LayoutContentMain({ children }: { children: React.ReactNode }) {
  return (
    <div className="col-span-12 lg:col-span-9 flex flex-col gap-4">
      {children}
    </div>
  )
}

export function LayoutContentSidebar({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="hidden lg:flex lg:col-span-3 flex-col gap-4 pt-14">
      <div className="sticky top-4 w-full flex flex-col gap-4">{children}</div>
    </div>
  )
}

export function LayoutContentCard({
  children,
  className,
  variant = "default",
}: {
  children: React.ReactNode
  className?: string
  variant?: "default" | "dark"
}) {
  return (
    <div
      className={cn(
        "rounded-md p-4 border border-gray-200",
        className,
        variant === "dark" ? "bg-gray-50" : "bg-white"
      )}
    >
      {children}
    </div>
  )
}
