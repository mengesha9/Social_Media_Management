export default function LayoutPage({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className="grid grid-cols-12 gap-3 min-h-screen">{children}</div>
}

export function LayoutPageNavigation({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <nav className="hidden lg:flex lg:col-span-2 flex-col p-2 pr-0 h-full">
      {children}
    </nav>
  )
}

export function LayoutPageContent({ children }: { children: React.ReactNode }) {
  return <main className="col-span-12 lg:col-span-10 flex flex-col p-2 pr-4 h-full">{children}</main>
}
