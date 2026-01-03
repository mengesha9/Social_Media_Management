"use client"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getLinkedInPosts } from "@/fetches/linkedin/getLinkedInPosts"
import { format } from "date-fns"
import { ExternalLink, FileText, Loader2 } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

interface Post {
  id: string
  content: string
  postedAt: Date
  postId: string
  createdAt: Date
  authorId: string
  authorName: string | null
  authorTitle: string | null
}

interface PostListProps {
  onRefresh?: number // Used to trigger refresh
}

export function PostList({ onRefresh }: PostListProps) {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPosts = async () => {
    try {
      setLoading(true)
      const result = await getLinkedInPosts(50)
      if (result.error) {
        setError(result.error)
      } else {
        setPosts(result.data as Post[])
        setError(null)
      }
    } catch (err) {
      setError("Failed to fetch posts")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPosts()
  }, [onRefresh])

  if (loading && posts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Posts</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="text-muted-foreground h-6 w-6 animate-spin" />
            <span className="text-muted-foreground ml-2">Loading posts...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Posts</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-destructive">{error}</div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Recent Posts ({posts.length})
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <FileText className="text-muted-foreground mb-4 h-12 w-12" />
            <div className="text-muted-foreground text-center">
              <p className="mb-1 font-medium">No posts added yet</p>
              <p className="text-sm">Create your first post using the form above</p>
            </div>
          </div>
        ) : (
          <div className="max-h-[600px] space-y-4 overflow-y-auto pr-2">
            {posts.map((post) => (
              <Card key={post.id} className="border-l-primary border-l-4">
                <CardContent className="pt-4">
                  <div className="space-y-3">
                    {/* Header with author and date */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        {post.authorName && (
                          <div className="mb-2">
                            <h3 className="font-semibold">{post.authorName}</h3>
                            {post.authorTitle && (
                              <p className="text-muted-foreground text-sm">{post.authorTitle}</p>
                            )}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="outline" className="text-xs">
                            Posted: {format(new Date(post.postedAt), "MMM d, yyyy")}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            ID:{" "}
                            {post.postId.length > 20
                              ? post.postId.substring(0, 20) + "..."
                              : post.postId}
                          </Badge>
                        </div>
                      </div>
                      <div className="text-muted-foreground text-right text-xs">
                        <div>Added to DB</div>
                        <div>{format(new Date(post.createdAt), "MMM d, yyyy")}</div>
                        <div>{format(new Date(post.createdAt), "h:mm a")}</div>
                      </div>
                    </div>

                    {/* Post content */}
                    <div className="border-t pt-3">
                      <p className="line-clamp-4 text-sm whitespace-pre-wrap">{post.content}</p>
                    </div>

                    {/* LinkedIn link */}
                    {post.postId && (
                      <div className="flex items-center gap-2 border-t pt-2">
                        <Link
                          href={`https://www.linkedin.com/feed/update/${post.postId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:text-primary/80 inline-flex items-center gap-1.5 text-sm hover:underline"
                        >
                          View on LinkedIn
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
