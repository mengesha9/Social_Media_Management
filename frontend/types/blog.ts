import { getBlogPosts, getBlogPost } from "@/fetches/blog/blog-fetches"
import { blogTable, InferSelectModel } from "@squib/db"

export type BlogPost = InferSelectModel<typeof blogTable>

export type BlogPostListItem = NonNullable<
  Awaited<ReturnType<typeof getBlogPosts>>["data"]
>[0]

export type BlogPostDetail = NonNullable<
  Awaited<ReturnType<typeof getBlogPost>>["data"]
>
