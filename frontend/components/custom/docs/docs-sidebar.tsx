import Link from "next/link"
import { cn } from "@/utils/ui/utils"
import { getAllDocs } from "@/lib/docs"

interface DocsSidebarProps {
  currentSlug?: string
  className?: string
}

export async function DocsSidebar({
  currentSlug,
  className,
}: DocsSidebarProps) {
  const docs = await getAllDocs()

  return (
    <div className={cn("w-full", className)}>
      <div className="sticky z-40 p-6">
        <h2 className="text-foreground mb-4 text-sm font-semibold tracking-wide">
          Documentation
        </h2>
        <nav className="space-y-1">
          {docs.map((doc) => (
            <Link
              key={doc.slug}
              href={`/docs/${doc.slug}`}
              className={cn(
                "hover:bg-muted block rounded-md px-3 py-2 text-sm transition-colors",
                currentSlug === doc.slug
                  ? "bg-muted text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {doc.title}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  )
}
