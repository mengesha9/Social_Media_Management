import { getBlogPosts } from "@/fetches/blog/blog-fetches"
import { BlogPostListItem } from "@/types/blog"
import { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: "Blog | Squib",
  description:
    "Latest insights, tutorials, and updates from the Squib team. Learn about AI agents, automation, and building the future of digital business.",
  keywords: "squib blog, AI agents, automation, tutorials, digital business",
  openGraph: {
    title: "Blog | Squib",
    description: "Latest insights, tutorials, and updates from the Squib team.",
    type: "website",
  },
}

function BlogPostSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-lg bg-white shadow-md">
      <div className="h-48 bg-gray-200"></div>
      <div className="p-6">
        <div className="mb-2 h-4 w-20 rounded bg-gray-200"></div>
        <div className="mb-3 h-6 w-3/4 rounded bg-gray-200"></div>
        <div className="mb-2 h-4 w-full rounded bg-gray-200"></div>
        <div className="h-4 w-2/3 rounded bg-gray-200"></div>
      </div>
    </div>
  )
}

async function BlogList() {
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

  return (
    <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
      {posts.map((post: BlogPostListItem) => (
        <Link
          key={post.id}
          href={`/blog/${post.slug}`}
          className="overflow-hidden rounded-lg bg-white shadow-md transition-shadow duration-300 hover:shadow-lg"
        >
          {post.featuredImage ? (
            <div className="relative h-48">
              <Image
                src={post.featuredImage}
                alt={post.featuredImageAlt || post.title}
                fill
                className="object-cover"
              />
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center bg-gradient-to-br from-blue-100 to-purple-100">
              <div className="text-2xl font-bold text-gray-400">Squib</div>
            </div>
          )}

          <div className="p-6">
            {post.category && (
              <span className="mb-3 inline-block rounded-full bg-blue-100 px-3 py-1 text-sm text-blue-800">
                {post.category}
              </span>
            )}

            <h2 className="mb-3 line-clamp-2 text-xl font-semibold text-gray-900">
              {post.title}
            </h2>

            {post.excerpt && (
              <p className="text-muted-foreground mb-4 line-clamp-3">
                {post.excerpt}
              </p>
            )}

            <div className="text-muted-foreground flex items-center justify-between text-sm">
              <time dateTime={post.publishedAt?.toISOString()}>
                {post.publishedAt?.toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </time>

              {post.tags && (
                <span className="text-xs">
                  {post.tags.split(",").slice(0, 2).join(", ")}
                </span>
              )}
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}

export default function BlogPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-12">
        {/* Header */}
        <div className="mb-12 text-center">
          <h1 className="mb-4 text-4xl font-bold text-gray-900">
            Latest from Squib
          </h1>
          <p className="text-muted-foreground mx-auto max-w-2xl text-xl">
            Insights, tutorials, and updates on AI agents, automation, and
            building the future of digital business.
          </p>
        </div>

        {/* Blog Posts */}
        <Suspense
          fallback={
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <BlogPostSkeleton key={i} />
              ))}
            </div>
          }
        >
          <BlogList />
        </Suspense>
      </div>
    </div>
  )
}
