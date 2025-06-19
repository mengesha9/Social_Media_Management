interface DocsLayoutProps {
  children: React.ReactNode
}

export default function DocsLayout({ children }: DocsLayoutProps) {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-background">
      {children}
    </div>
  )
}
