import Link from "next/link"
import { ChevronRight, Home } from "lucide-react"

interface DocsBreadcrumbProps {
  title: string
  slug: string
}

export function DocsBreadcrumb({ title }: DocsBreadcrumbProps) {
  return (
    <nav className="text-muted-foreground mb-6 flex items-center space-x-1 text-sm">
      <Link
        href="/docs"
        className="hover:text-foreground flex items-center transition-colors duration-200"
      >
        <Home className="h-4 w-4" />
        <span className="ml-1">Docs</span>
      </Link>
      <ChevronRight className="text-muted-foreground h-4 w-4" />
      <span className="text-foreground font-medium">{title}</span>
    </nav>
  )
}
