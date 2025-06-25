import { DocsSidebar } from "@/components/custom/docs/docs-sidebar"
import { Suspense } from "react"

interface DocLayoutProps {
  children: React.ReactNode
  params: Promise<{
    slug: string
  }>
}

function SidebarSkeleton() {
  return (
    <div className="border-border bg-background/95 supports-[backdrop-filter]:bg-background/60 w-64 border-r backdrop-blur">
      <div className="p-6">
        <div className="bg-muted mb-4 h-6 w-32 animate-pulse rounded" />
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-muted h-8 animate-pulse rounded" />
          ))}
        </div>
      </div>
    </div>
  )
}

export default async function DocLayout({ children, params }: DocLayoutProps) {
  const { slug } = await params

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      {/* Left Sidebar */}
      <aside className="border-border mt-16 flex-shrink-0 hidden w-64 border-r md:block">
        <Suspense fallback={<SidebarSkeleton />}>
          <DocsSidebar currentSlug={slug} />
        </Suspense>
      </aside>

      {/* Main Content */}
      <main className="max-w-none min-w-0 flex-1">{children}</main>
    </div>
  )
}
