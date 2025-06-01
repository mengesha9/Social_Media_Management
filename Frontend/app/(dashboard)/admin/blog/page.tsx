import { getAllBlogPosts } from "@/fetches/blog/blog-fetches"
import { Suspense } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Edit3 } from "lucide-react"
import { BlogPostsGrid } from "./components/blog-posts-grid"

type BlogPostListItem = NonNullable<
  Awaited<ReturnType<typeof getAllBlogPosts>>["data"]
>[0]

function BlogPostSkeleton() {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="space-y-3">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-20 w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-6 w-20" />
          </div>
          <div className="flex gap-2 pt-2">
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-8 w-16" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

async function BlogPostsList() {
  const { data: posts, error } = await getAllBlogPosts()

  if (error || !posts) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">Failed to load blog posts.</p>
          <p className="text-muted-foreground mt-2 text-sm">
            Please try refreshing the page or contact support if the issue
            persists.
          </p>
        </CardContent>
      </Card>
    )
  }

  if (posts.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-4 py-16 text-center">
          <div className="bg-muted mx-auto flex h-12 w-12 items-center justify-center rounded-full">
            <Edit3 className="text-muted-foreground h-6 w-6" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">No blog posts yet</h3>
            <p className="text-muted-foreground">
              Get started by creating your first blog post.
            </p>
          </div>
          <Button asChild>
            <Link href="/admin/blog/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Post
            </Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return <BlogPostsGrid posts={posts} />
}

export default function AdminBlogPage() {
  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-foreground text-3xl font-bold">
              Blog Management
            </h1>
            <p className="text-muted-foreground">
              Create, edit, and manage your blog content
            </p>
          </div>
          <Button asChild size="lg">
            <Link href="/admin/blog/new">
              <Plus className="mr-2 h-4 w-4" />
              Create New Post
            </Link>
          </Button>
        </div>
      </div>

      {/* Content */}
      <Suspense
        fallback={
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <BlogPostSkeleton key={i} />
            ))}
          </div>
        }
      >
        <BlogPostsList />
      </Suspense>
    </div>
  )
}
