import { getBlogPosts } from "@/fetches/blog/blog-fetches"
import { MetadataRoute } from "next"

interface RouteInfo {
  path: string
  changeFrequency: MetadataRoute.Sitemap[0]["changeFrequency"]
  priority: number
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://heysquib.com"

  // Static routes with custom metadata
  const staticRoutes: RouteInfo[] = [
    { path: "", changeFrequency: "daily", priority: 1.0 },
    { path: "/llms.txt", changeFrequency: "weekly", priority: 0.8 },
    { path: "/blog", changeFrequency: "weekly", priority: 0.8 },
    { path: "/docs", changeFrequency: "weekly", priority: 0.8 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.5 },
    { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
    { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
  ]

  // Discover dynamic routes (you can extend this to fetch from database)
  const dynamicRoutes: RouteInfo[] = await getDynamicRoutes()

  // Combine all routes
  const allRoutes = [...staticRoutes, ...dynamicRoutes]

  return allRoutes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: new Date(),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))
}

async function getDynamicRoutes(): Promise<RouteInfo[]> {
  const routes: RouteInfo[] = []

  try {
    const blogPosts = await getBlogPosts(100)
    if (!blogPosts.data || blogPosts.error) {
      return routes
    }
    blogPosts.data.forEach((post) => {
      routes.push({
        path: `/blog/${post.slug}`,
        changeFrequency: "weekly",
        priority: 0.6,
      })
    })
  } catch (error) {
    console.error("Error fetching dynamic routes:", error)
  }

  return routes
}
