import "server-only"

import { db, blogTable } from "@squib/db"
import { and, desc, eq } from "drizzle-orm"
import { getUserInfo } from "../user/getUserInfo"

// Get all blog posts (requires authentication)
export async function getAllBlogPosts() {
  try {
    // Check if user is authorized (basic auth check - you may want to enhance this)
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    const posts = await db.select().from(blogTable)

    // Sort in JavaScript to avoid Drizzle version conflicts
    const sortedPosts = posts.sort(
      (a, b) =>
        new Date(b.updatedAt!).getTime() - new Date(a.updatedAt!).getTime()
    )

    return { data: sortedPosts, error: null }
  } catch (error) {
    console.error("Error fetching all blog posts:", error)
    return { data: null, error: "Failed to fetch blog posts" }
  }
}

// Get a blog post for editing (requires authentication)
export async function getBlogPostForEdit(id: string) {
  try {
    // Check if user is authorized (basic auth check - you may want to enhance this)
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { data: null, error: "Not authenticated" }
    }

    const post = await db.query.blogTable.findFirst({
      where: eq(blogTable.id, id),
    })

    if (!post) {
      return { data: null, error: "Blog post not found" }
    }

    return { data: post, error: null }
  } catch (error) {
    console.error("Error fetching blog post for edit:", error)
    return { data: null, error: "Failed to fetch blog post" }
  }
}

// Get published blog posts by category (public)
export async function getBlogPostsByCategory(
  category: string,
  limit: number = 20
) {
  try {
    const posts = await db.query.blogTable.findMany({
      where: and(
        eq(blogTable.isPublished, true),
        eq(blogTable.category, category)
      ),
      orderBy: desc(blogTable.publishedAt),
      limit,
      columns: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        featuredImage: true,
        featuredImageAlt: true,
        publishedAt: true,
        category: true,
        tags: true,
      },
    })

    return { data: posts, error: null }
  } catch (error) {
    console.error("Error fetching blog posts by category:", error)
    return { data: null, error: "Failed to fetch blog posts by category" }
  }
}

// Get a single published blog post by slug (public)
export async function getBlogPost(slug: string) {
  try {
    const post = await db.query.blogTable.findFirst({
      where: and(eq(blogTable.slug, slug), eq(blogTable.isPublished, true)),
    })

    if (!post) {
      return { data: null, error: "Blog post not found" }
    }

    return { data: post, error: null }
  } catch (error) {
    console.error("Error fetching blog post:", error)
    return { data: null, error: "Failed to fetch blog post" }
  }
}

// Get published blog posts with pagination (public)
export async function getBlogPosts(limit: number = 20) {
  try {
    const posts = await db.query.blogTable.findMany({
      where: eq(blogTable.isPublished, true),
      orderBy: desc(blogTable.publishedAt),
      limit,
      columns: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        featuredImage: true,
        featuredImageAlt: true,
        publishedAt: true,
        category: true,
        tags: true,
      },
    })

    return { data: posts, error: null }
  } catch (error) {
    console.error("Error fetching blog posts:", error)
    return { data: null, error: "Failed to fetch blog posts" }
  }
}
