"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Search, Eye, Edit3, Calendar, Tag } from "lucide-react"
import { getAllBlogPosts } from "@/fetches/blog/blog-fetches"

type BlogPostListItem = NonNullable<
  Awaited<ReturnType<typeof getAllBlogPosts>>["data"]
>[0]

function BlogPostCard({ post }: { post: BlogPostListItem }) {
  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-3">
            {/* Title and Status */}
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <h3 className="text-foreground line-clamp-2 text-lg font-semibold">
                  {post.title}
                </h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  /{post.slug}
                </p>
              </div>
              <Badge
                variant={post.isPublished ? "default" : "outline"}
                className={
                  post.isPublished
                    ? "border-green-200 bg-green-100 text-green-800"
                    : ""
                }
              >
                {post.isPublished ? "Published" : "Draft"}
              </Badge>
            </div>

            {/* Excerpt */}
            {post.excerpt && (
              <p className="text-muted-foreground line-clamp-2 text-sm">
                {post.excerpt}
              </p>
            )}

            {/* Meta Information */}
            <div className="text-muted-foreground flex flex-wrap gap-4 text-sm">
              {post.updatedAt && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {post.updatedAt.toLocaleDateString()}
                </div>
              )}
              {post.category && (
                <div className="flex items-center gap-1">
                  <Tag className="h-3 w-3" />
                  {post.category}
                </div>
              )}
            </div>

            {/* Tags */}
            {post.tags && (
              <div className="flex flex-wrap gap-1">
                {post.tags.split(",").map((tag: string, index: number) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {tag.trim()}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <Link href={`/admin/blog/edit/${post.id}`}>
              <Button variant="outline" size="sm" className="w-full">
                <Edit3 className="mr-2 h-4 w-4" />
                Edit
              </Button>
            </Link>

            {post.isPublished && (
              <Link href={`/blog/${post.slug}`} target="_blank">
                <Button variant="outline" size="sm" className="w-full">
                  <Eye className="mr-2 h-4 w-4" />
                  View
                </Button>
              </Link>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function BlogPostsGrid({ posts }: { posts: BlogPostListItem[] }) {
  const [searchQuery, setSearchQuery] = useState("")

  const filteredPosts = useMemo(() => {
    if (!searchQuery.trim()) return posts

    const query = searchQuery.toLowerCase()
    return posts.filter(
      (post) =>
        post.title.toLowerCase().includes(query) ||
        post.slug.toLowerCase().includes(query) ||
        post.excerpt?.toLowerCase().includes(query) ||
        post.content.toLowerCase().includes(query) ||
        post.category?.toLowerCase().includes(query) ||
        post.tags?.toLowerCase().includes(query)
    )
  }, [posts, searchQuery])

  const publishedCount = filteredPosts.filter((post) => post.isPublished).length
  const draftCount = filteredPosts.length - publishedCount

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100">
                <Edit3 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{filteredPosts.length}</p>
                <p className="text-muted-foreground text-sm">
                  {searchQuery ? "Filtered Posts" : "Total Posts"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100">
                <Eye className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{publishedCount}</p>
                <p className="text-muted-foreground text-sm">Published</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-100">
                <Edit3 className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{draftCount}</p>
                <p className="text-muted-foreground text-sm">Drafts</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search Bar */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transform" />
            <Input
              placeholder="Search posts by title, content, or tags..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          {searchQuery && (
            <p className="text-muted-foreground mt-2 text-sm">
              Found {filteredPosts.length} post
              {filteredPosts.length !== 1 ? "s" : ""} matching &ldquo;
              {searchQuery}&rdquo;
            </p>
          )}
        </CardContent>
      </Card>

      {/* Posts Grid */}
      {filteredPosts.length === 0 && searchQuery ? (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="bg-muted mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full">
              <Search className="text-muted-foreground h-6 w-6" />
            </div>
            <h3 className="mb-2 text-lg font-semibold">No posts found</h3>
            <p className="text-muted-foreground">
              Try adjusting your search terms or{" "}
              <button
                onClick={() => setSearchQuery("")}
                className="text-primary hover:underline"
              >
                clear the search
              </button>
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => (
            <BlogPostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  )
}
