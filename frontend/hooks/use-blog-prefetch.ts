"use client"

import { BlogPostListItem } from "@/types/blog"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef } from "react"
import { toast } from "sonner"

export function useBlogPrefetch() {
  const router = useRouter()
  const prefetchedRoutes = useRef<Set<string>>(new Set())
  const observers = useRef<Map<string, IntersectionObserver>>(new Map())

  // Simple route prefetching
  const prefetchRoute = useCallback(
    async (slug: string) => {
      if (prefetchedRoutes.current.has(slug)) return

      try {
        await router.prefetch(`/blog/${slug}`)
        prefetchedRoutes.current.add(slug)
      } catch (error) {
        toast.error(`Failed to prefetch route: ${slug}`)
      }
    },
    [router],
  )

  // Prefetch top posts immediately
  const prefetchImmediate = useCallback(
    (posts: BlogPostListItem[], count = 3) => {
      const topPosts = posts.slice(0, count)
      topPosts.forEach((post, index) => {
        // Stagger the requests slightly
        setTimeout(() => {
          prefetchRoute(post.slug)
        }, index * 50)
      })
    },
    [prefetchRoute],
  )

  // Setup intersection observer for scroll-based prefetching
  const setupIntersectionObserver = useCallback(
    (element: HTMLElement, slug: string) => {
      if (observers.current.has(slug)) return

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              prefetchRoute(slug)
              observer.unobserve(entry.target)
              observers.current.delete(slug)
            }
          })
        },
        { rootMargin: "200px", threshold: 0.1 },
      )

      observer.observe(element)
      observers.current.set(slug, observer)
    },
    [prefetchRoute],
  )

  // Prefetch on hover
  const prefetchOnHover = useCallback(
    (slug: string) => {
      prefetchRoute(slug)
    },
    [prefetchRoute],
  )

  // Cleanup
  useEffect(() => {
    return () => {
      observers.current.forEach((observer) => observer.disconnect())
      observers.current.clear()
    }
  }, [])

  return {
    prefetchImmediate,
    setupIntersectionObserver,
    prefetchOnHover,
  }
}
