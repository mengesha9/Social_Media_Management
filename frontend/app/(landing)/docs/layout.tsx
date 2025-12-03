type DocsLayoutProps = {
  children: React.ReactNode
}

export default function DocsLayout({ children }: DocsLayoutProps) {
  return <div className="bg-background min-h-[calc(100vh-4rem)]">{children}</div>
}
