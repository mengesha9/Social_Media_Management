type DocLayoutProps = {
  children: React.ReactNode
  params: Promise<{
    slug: string
  }>
}

export default async function DocLayout({ children, params }: DocLayoutProps) {
  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* Main Content */}
      <main className="max-w-none min-w-0 bg-background-secondary">{children}</main>
    </div>
  )
}
