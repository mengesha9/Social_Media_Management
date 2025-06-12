import { getBlogPosts } from "@/fetches/blog/blog-fetches"
import { MetadataRoute } from "next"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://heysquib.com"

  // Priority 1.0 - Homepage
  const homepage: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
  ]

  // Priority 0.8 - Core Content Hub
  const contentHubs: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
  ]

  // Priority 0.7 - Core Pages
  const corePages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ]

  // Priority 0.65 - LLMs Files (following competitor pattern)
  const llmsPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/llms.txt`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ]

  // Priority 0.64 - Blog Posts (matching competitor strategy)
  const { data: posts } = await getBlogPosts(100) // Get 100 published posts - will need to update if we have more blogs
  const blogPages: MetadataRoute.Sitemap = posts
    ? posts.map((post) => ({
        url: `${baseUrl}/blog/${post.slug}`,
        lastModified: post.publishedAt || new Date(),
        changeFrequency: "weekly" as const,
        priority: 0.64,
      }))
    : []

  // Priority 0.3 - Legal Pages
  const legalPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ]

  return [
    ...homepage,
    ...contentHubs,
    ...corePages,
    ...llmsPages,
    ...blogPages,
    ...legalPages,
  ]
}
