import { getBlogPosts } from "@/fetches/blog/blog-fetches"
import { Metadata } from "next"
import { Suspense } from "react"
import { BlogFilterView } from "@/app/(landing)/blog/blog-filter-view"

export const metadata: Metadata = {
  title: "Blog | Squib",
  description:
    "Latest insights, tutorials, and updates from the Squib team. Learn about AI agents, automation, and building the future of digital business.",
  keywords: "squib blog, AI agents, automation, tutorials, digital business",
  alternates: {
    canonical: "https://www.heysquib.com/blog",
  },
  openGraph: {
    title: "Blog | Squib",
    description: "Latest insights, tutorials, and updates from the Squib team.",
    type: "website",
    url: "https://www.heysquib.com/blog",
  },
}

async function BlogPageContent() {
  const { data: posts, error } = await getBlogPosts(20)

  if (error || !posts) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground">
          No blog posts available at the moment.
        </p>
      </div>
    )
  }

  // BlogFilterView now includes intelligent prefetching for optimal performance
  return <BlogFilterView initialPosts={posts} />
}

export default function BlogPage() {
  return (
    <div className="bg-background min-h-screen">
      <div className="container mx-auto px-4 py-12">
        {/* Header */}
        <div className="mb-12 text-center">
          <p className="mb-2 font-medium text-[#9153C5]">Insights & Updates</p>
          <h1 className="text-foreground mb-4 text-4xl font-bold">
            Latest from Squib
          </h1>
          <p className="text-muted-foreground mx-auto max-w-2xl text-xl">
            Insights, tutorials, and updates on AI agents, automation, and
            building the future of digital business.
          </p>
        </div>

        {/* Blog Content with Filters */}
        <Suspense
          fallback={
            <div className="flex gap-8">
              <div className="flex-1">
                <div className="space-y-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="hidden animate-pulse rounded-lg bg-white/20 p-6 md:block"
                    >
                      <div className="flex gap-6">
                        <div className="flex-1">
                          <div className="mb-2 h-4 w-24 rounded bg-neutral-200"></div>
                          <div className="mb-3 h-8 w-3/4 rounded bg-neutral-200"></div>
                          <div className="mb-4 h-4 w-full rounded bg-neutral-200"></div>
                          <div className="mb-2 h-4 w-2/3 rounded bg-neutral-200"></div>
                        </div>
                        <div className="h-40 w-60 rounded bg-neutral-200"></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="hidden w-80 md:block">
                <div className="animate-pulse space-y-4 rounded-lg bg-white/20 p-6">
                  <div className="h-6 w-20 rounded bg-neutral-200"></div>
                  <div className="space-y-2">
                    <div className="h-4 w-full rounded bg-neutral-200"></div>
                    <div className="h-4 w-3/4 rounded bg-neutral-200"></div>
                  </div>
                </div>
              </div>
            </div>
          }
        >
          <BlogPageContent />
        </Suspense>
      </div>
    </div>
  )
}
