import { cn } from "@/lib/utils"

export default function LayoutContent({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="w-full flex gap-4 flex-col lg:flex-row">{children}</div>
  )
}

export function LayoutContentMain({ children }: { children: React.ReactNode }) {
  return <div className="lg:flex-1 w-full min-h-screen flex flex-col gap-4 pb-12 pt-2 relative">{children}</div>
}

export function LayoutContentSidebar({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="w-full lg:w-[300px] flex flex-col gap-4 pt-16">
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
