export default function LayoutContent({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className="grid grid-cols-12 gap-5">{children}</div>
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
    <div className="hidden lg:flex lg:col-span-3 flex-col gap-4 mt-14">
      {children}
    </div>
  )
}
