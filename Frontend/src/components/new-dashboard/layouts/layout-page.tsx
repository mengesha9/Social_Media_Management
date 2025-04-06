export default function LayoutPage({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`grid grid-cols-12 gap-3 min-h-screen ${className}`}>
      {children}
    </div>
  )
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

export function LayoutPageContent({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <main
      className={`col-span-12 lg:col-span-10 flex flex-col p-2 pr-4 h-full ${className}`}
    >
      {children}
    </main>
  )
}

export function LayoutSinglePageContent({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <main
      className={`col-span-12 lg:col-start-3 lg:col-span-8 flex flex-col p-2 h-full ${className}`}
    >
      {children}
    </main>
  )
}
