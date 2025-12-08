import { BlogFilterView } from "@/app/(landing)/blog/blog-filter-view"
import { getBlogPosts } from "@/fetches/blog/blog-fetches"
import { Metadata } from "next"
import { Suspense } from "react"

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
      <div className="py-12 text-center sm:py-16">
        <svg
          className="text-muted-foreground mx-auto mb-4 h-12 w-12"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
          />
        </svg>
        <h2 className="text-foreground mb-2 text-2xl font-semibold">No blog posts available</h2>
        <p className="text-muted-foreground">Check back soon for insights and updates.</p>
      </div>
    )
  }

  return <BlogFilterView initialPosts={posts} />
}

export default function BlogPage() {
  return (
    <div className="bg-background-secondary min-h-screen">
      <div className="mx-auto w-full max-w-7xl space-y-4 px-4 py-12 sm:space-y-6 sm:px-6 sm:py-16 lg:px-8 lg:py-24">
        <div className="space-y-4 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Latest from Squib
          </h1>
          <p className="text-muted-foreground mx-auto max-w-2xl text-lg sm:text-xl">
            Insights, tutorials, and updates on AI agents, automation, and building the future of
            digital business.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="flex flex-col gap-8 lg:flex-row">
              <div className="flex-1">
                <div className="space-y-8 lg:space-y-10">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="bg-muted/20 hidden animate-pulse rounded-lg p-6 md:block"
                    >
                      <div className="flex gap-6">
                        <div className="flex-1">
                          <div className="bg-muted mb-2 h-4 w-24 rounded"></div>
                          <div className="bg-muted mb-3 h-8 w-3/4 rounded"></div>
                          <div className="bg-muted mb-4 h-4 w-full rounded"></div>
                          <div className="bg-muted mb-2 h-4 w-2/3 rounded"></div>
                        </div>
                        <div className="bg-muted h-40 w-60 rounded"></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="hidden w-full lg:block lg:w-80">
                <div className="bg-muted/20 animate-pulse space-y-4 rounded-lg p-6">
                  <div className="bg-muted h-6 w-20 rounded"></div>
                  <div className="space-y-2">
                    <div className="bg-muted h-4 w-full rounded"></div>
                    <div className="bg-muted h-4 w-3/4 rounded"></div>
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
