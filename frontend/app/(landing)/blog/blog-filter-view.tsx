"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useBlogPrefetch } from "@/hooks/use-blog-prefetch"
import { BlogPostListItem } from "@/types/blog"
import { X } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"

type BlogFilterViewProps = {
  initialPosts: BlogPostListItem[]
}

type SortBy = "newest" | "oldest"
type ReadFilter = "all" | "quick" | "medium" | "long"

export function BlogFilterView({ initialPosts }: BlogFilterViewProps) {
  const [sortBy, setSortBy] = useState<SortBy>("newest")
  const [readFilter, setReadFilter] = useState<ReadFilter>("all")
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState<string>("")

  // Extract all unique tags from posts
  const allTags = useMemo(() => {
    const tagSet = new Set<string>()
    initialPosts.forEach((post) => {
      if (post.tags) {
        post.tags
          .split(",")
          .map((tag) => tag.trim())
          .forEach((tag) => tagSet.add(tag))
      }
    })
    return Array.from(tagSet).sort()
  }, [initialPosts])

  // Filter and sort posts based on current filters
  const filteredPosts = useMemo(() => {
    let filtered = [...initialPosts]

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim()
      filtered = filtered.filter((post) => {
        const titleMatch = post.title.toLowerCase().includes(query)
        const excerptMatch = post.excerpt?.toLowerCase().includes(query) || false
        return titleMatch || excerptMatch
      })
    }

    // Filter by tags
    if (selectedTags.length > 0) {
      filtered = filtered.filter((post) => {
        if (!post.tags) return false
        const postTags = post.tags.split(",").map((tag) => tag.trim())
        return selectedTags.some((selectedTag) => postTags.includes(selectedTag))
      })
    }

    // Sort posts
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "newest":
          return new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
        case "oldest":
          return new Date(a.publishedAt || 0).getTime() - new Date(b.publishedAt || 0).getTime()
        default:
          return 0
      }
    })

    return filtered
  }, [initialPosts, sortBy, selectedTags, searchQuery])

  // Initialize optimized prefetching
  const { prefetchImmediate, setupIntersectionObserver, prefetchOnHover } = useBlogPrefetch()

  // Prefetch top posts immediately when filtered posts change
  useEffect(() => {
    if (filteredPosts.length > 0) {
      prefetchImmediate(filteredPosts, 3)
    }
  }, [filteredPosts, prefetchImmediate])

  const handleTagClick = (tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  const clearFilters = () => {
    setSortBy("newest")
    setReadFilter("all")
    setSelectedTags([])
    setSearchQuery("")
  }

  // Component for blog post item with enhanced prefetching
  const BlogPostItem = ({ post, index }: { post: BlogPostListItem; index: number }) => {
    const elementRef = useRef<HTMLAnchorElement>(null)

    useEffect(() => {
      if (elementRef.current && index >= 3) {
        // Only setup intersection observer for posts beyond the first 3
        setupIntersectionObserver(elementRef.current, post.slug)
      }
    }, [post.slug, index])

    return (
      <Link
        ref={elementRef}
        key={post.id}
        href={`/blog/${post.slug}`}
        className="group block"
        onMouseEnter={() => prefetchOnHover(post.slug)}
      >
        {/* Desktop Horizontal Layout */}
        <div className="border-border hover:bg-muted/50 hover:border-primary/20 relative hidden overflow-hidden border-b border-dotted transition-all duration-300 ease-out will-change-transform hover:shadow-lg md:block">
          <div
            className="from-primary/5 pointer-events-none absolute inset-0 bg-gradient-to-br via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            aria-hidden="true"
          />
          <div className="relative z-10 flex gap-8 p-6">
            <div className="flex-1">
              <time className="text-muted-foreground mb-3 block text-sm font-medium">
                {post.publishedAt?.toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </time>

              <h2 className="text-foreground group-hover:text-primary mb-4 text-2xl leading-tight font-bold transition-colors duration-300 sm:text-3xl">
                {post.title}
              </h2>

              {post.excerpt && (
                <p className="text-muted-foreground mb-6 line-clamp-2 text-base leading-relaxed">
                  {post.excerpt}
                </p>
              )}

              <div className="text-muted-foreground flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <svg
                    className="h-4 w-4"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>5 min read</span>
                </div>

                {post.tags && (
                  <div className="flex gap-2">
                    {post.tags
                      .split(",")
                      .slice(0, 2)
                      .map((tag, index) => (
                        <span
                          key={index}
                          className="text-muted-foreground bg-muted border-border/50 rounded-md border px-3 py-1.5 text-xs font-medium"
                        >
                          {tag.trim()}
                        </span>
                      ))}
                  </div>
                )}
              </div>
            </div>

            {post.featuredImage ? (
              <div className="relative h-48 w-72 flex-shrink-0 overflow-hidden rounded-lg">
                <Image
                  src={post.featuredImage}
                  alt={post.featuredImageAlt || post.title}
                  fill
                  className="object-cover transition-transform duration-300 will-change-transform group-hover:scale-105"
                />
              </div>
            ) : (
              <div className="from-primary/20 to-primary/50 flex h-48 w-72 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br shadow-sm">
                <div className="text-primary text-2xl font-bold">Squib</div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Vertical Layout */}
        <div className="border-border bg-background-secondary hover:border-primary/20 hover:bg-muted/50 relative overflow-hidden rounded-lg border shadow-sm transition-all duration-300 ease-out will-change-transform hover:shadow-xl md:hidden">
          <div
            className="from-primary/5 pointer-events-none absolute inset-0 bg-gradient-to-br via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            aria-hidden="true"
          />
          {post.featuredImage ? (
            <div className="relative h-56">
              <Image
                src={post.featuredImage}
                alt={post.featuredImageAlt || post.title}
                fill
                className="object-cover"
              />
            </div>
          ) : (
            <div className="from-primary/20 to-primary/50 flex h-56 items-center justify-center bg-gradient-to-br">
              <div className="text-primary text-3xl font-bold">Squib</div>
            </div>
          )}

          <div className="relative z-10 p-6">
            {post.category && (
              <span className="border-primary/30 bg-primary/10 text-primary mb-3 inline-block rounded-full border px-4 py-1.5 text-sm font-medium">
                {post.category}
              </span>
            )}

            <h2 className="text-foreground mb-3 line-clamp-2 text-xl leading-tight font-bold sm:text-2xl">
              {post.title}
            </h2>

            {post.excerpt && (
              <p className="text-muted-foreground mb-5 line-clamp-3 text-base leading-relaxed">
                {post.excerpt}
              </p>
            )}

            <div className="text-muted-foreground flex items-center justify-between text-sm">
              <time dateTime={post.publishedAt?.toISOString()} className="font-medium">
                {post.publishedAt?.toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </time>

              {post.tags && (
                <span className="text-xs font-medium">
                  {post.tags.split(",").slice(0, 2).join(", ")}
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>
    )
  }

  return (
    <div className="space-y-8 lg:space-y-12">
      <div className="max-w-2xl">
        <label htmlFor="blog-search" className="text-foreground mb-2 block text-sm font-semibold">
          Search articles
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
            <svg
              className="text-muted-foreground h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
          <input
            id="blog-search"
            type="text"
            placeholder="Search by title or topic..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-foreground placeholder-muted-foreground border-border bg-background hover:border-border-hover focus:border-primary focus:ring-primary w-full rounded-lg border py-3 pr-12 pl-12 text-base shadow-sm transition-all focus:ring-2 focus:outline-none"
            aria-label="Search blog posts"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex items-center pr-4 transition-colors"
              aria-label="Clear search"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        {searchQuery && (
          <p className="text-muted-foreground mt-2 text-sm">
            {filteredPosts.length} {filteredPosts.length === 1 ? "result" : "results"} found
          </p>
        )}
      </div>

      <div className="flex flex-col gap-8 lg:flex-row lg:gap-12">
        <div className="flex-1">
          {filteredPosts.length === 0 ? (
            <div className="py-12 text-center sm:py-16">
              <svg
                className="text-muted-foreground mx-auto mb-6 h-16 w-16"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <h2 className="text-foreground mb-3 text-2xl font-semibold">
                {searchQuery.trim() || selectedTags.length > 0
                  ? "No blog posts match your filters"
                  : "No blog posts found"}
              </h2>
              <p className="text-muted-foreground mx-auto mb-6 max-w-md">
                {searchQuery.trim() || selectedTags.length > 0
                  ? "Try adjusting your search or filters to find what you're looking for."
                  : "Check back soon for new content."}
              </p>
              {(searchQuery.trim() || selectedTags.length > 0) && (
                <button
                  onClick={clearFilters}
                  className="text-primary hover:text-primary/90 font-medium underline underline-offset-2 transition-colors"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-8 lg:space-y-10">
              {filteredPosts.map((post, index) => (
                <BlogPostItem key={post.id} post={post} index={index} />
              ))}
            </div>
          )}
        </div>

        <div className="w-full lg:w-80 lg:flex-shrink-0">
          <label className="text-foreground mb-2 block text-sm font-semibold lg:hidden">
            Filters
          </label>
          <div className="bg-background-secondary border-border/50 space-y-6 rounded-lg border p-6 shadow-sm lg:sticky lg:top-32">
            <div>
              <label className="text-foreground mb-3 block text-sm font-semibold">Sort by</label>
              <Select value={sortBy} onValueChange={(value: SortBy) => setSortBy(value)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select sort order" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="oldest">Oldest first</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-foreground mb-3 block text-sm font-semibold">Read time</label>
              <Select
                value={readFilter}
                onValueChange={(value: ReadFilter) => setReadFilter(value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select read time" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All read times</SelectItem>
                  <SelectItem value="quick">Quick read (1-3 min)</SelectItem>
                  <SelectItem value="medium">Medium read (4-7 min)</SelectItem>
                  <SelectItem value="long">Long read (8+ min)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-foreground mb-3 block text-sm font-semibold">
                Choose topics
              </label>
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => handleTagClick(tag)}
                    className={`rounded-md px-3 py-2 text-sm font-medium transition-all duration-200 ${
                      selectedTags.includes(tag)
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-muted text-foreground hover:bg-muted-less hover:border-border-hover cursor-pointer border"
                    }`}
                    aria-pressed={selectedTags.includes(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
