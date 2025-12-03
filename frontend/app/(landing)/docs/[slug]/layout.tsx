type DocLayoutProps = {
  children: React.ReactNode
}

export default async function DocLayout({ children }: DocLayoutProps) {
  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* Main Content */}
      <main className="bg-background-secondary max-w-none min-w-0">{children}</main>
    </div>
  )
}
