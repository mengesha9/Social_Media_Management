import { getBlogPosts } from "@/fetches/blog/blog-fetches"

export type BlogPostListItem = NonNullable<
  Awaited<ReturnType<typeof getBlogPosts>>["data"]
>[0]
