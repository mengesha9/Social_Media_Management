import { DocsBreadcrumb } from "@/components/custom/docs/docs-breadcrumb"
import { DocsSidebar } from "@/components/custom/docs/docs-sidebar"
import { DocsTableOfContents } from "@/components/custom/docs/docs-table-of-contents"
import { MarkdownContent } from "@/components/custom/docs/markdown-content"
import { getAllDocSlugs, getDocBySlug } from "@/lib/docs"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

type DocPageProps = {
  params: Promise<{
    slug: string
  }>
}

// Generate metadata for each doc page
export async function generateMetadata({ params }: DocPageProps): Promise<Metadata> {
  const { slug } = await params
  const doc = await getDocBySlug(slug)

  if (!doc) {
    return {
      title: "Not Found",
      description: "The requested documentation page could not be found.",
    }
  }

  return {
    title: `${doc.title} - Persona by Squib Documentation`,
    description:
      doc.description || `Learn more about ${doc.title} in the Persona by Squib documentation.`,
    alternates: {
      canonical: `https://www.heysquib.com/docs/${slug}`,
    },
    openGraph: {
      title: `${doc.title} - Persona by Squib Documentation`,
      description:
        doc.description || `Learn more about ${doc.title} in the Persona by Squib documentation.`,
      type: "article",
      url: `https://www.heysquib.com/docs/${slug}`,
    },
  }
}

// Generate static params for all docs
export async function generateStaticParams() {
  const slugs = getAllDocSlugs()
  return slugs.map((slug) => ({
    slug,
  }))
}

export default async function DocPage({ params }: DocPageProps) {
  const { slug } = await params

  if (!slug || slug.trim() === "") {
    notFound()
  }

  const doc = await getDocBySlug(slug)

  if (!doc) {
    notFound()
  }

  return (
    <div className="bg-background-secondary mx-auto min-h-screen max-w-screen-2xl px-6 py-8 xl:px-8 xl:pr-4">
      <DocsBreadcrumb title={doc.title} slug={slug} />

      <div className="flex gap-8">
        {/* Main Content */}
        <div className="min-w-0 flex-1">
          <article>
            <header className="mb-8">
              <h1 className="mb-2 text-4xl font-bold tracking-tight">{doc.title}</h1>
              {doc.description && (
                <p className="text-muted-foreground text-lg">{doc.description}</p>
              )}
            </header>
            <MarkdownContent content={doc.content} />
          </article>
        </div>

        {/* Right Sidebar - Documentation navigation and Table of Contents */}
        <div className="hidden shrink-0 pr-6 pl-4 md:block md:w-48 lg:w-64">
          <div className="sticky top-36 z-40 space-y-6">
            {/* Documentation Navigation */}
            <Suspense
              fallback={
                <div className="space-y-1">
                  <div className="bg-muted mb-4 h-6 w-32 animate-pulse rounded" />
                  <div className="space-y-2">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="bg-muted h-8 animate-pulse rounded" />
                    ))}
                  </div>
                </div>
              }
            >
              <DocsSidebar currentSlug={slug} />
            </Suspense>

            {/* Table of Contents */}
            <DocsTableOfContents content={doc.content} currentSlug={slug} />
          </div>
        </div>
      </div>
    </div>
  )
}
