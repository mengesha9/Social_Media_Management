"use client"

import { useState, useMemo, useEffect, useRef } from "react"
import { BlogPostListItem } from "@/types/blog"
import { Search } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { useBlogPrefetch } from "@/hooks/use-blog-prefetch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface BlogFilterViewProps {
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
        const excerptMatch =
          post.excerpt?.toLowerCase().includes(query) || false
        return titleMatch || excerptMatch
      })
    }

    // Filter by tags
    if (selectedTags.length > 0) {
      filtered = filtered.filter((post) => {
        if (!post.tags) return false
        const postTags = post.tags.split(",").map((tag) => tag.trim())
        return selectedTags.some((selectedTag) =>
          postTags.includes(selectedTag)
        )
      })
    }

    // Sort posts
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "newest":
          return (
            new Date(b.publishedAt || 0).getTime() -
            new Date(a.publishedAt || 0).getTime()
          )
        case "oldest":
          return (
            new Date(a.publishedAt || 0).getTime() -
            new Date(b.publishedAt || 0).getTime()
          )
        default:
          return 0
      }
    })

    return filtered
  }, [initialPosts, sortBy, selectedTags, searchQuery])

  // Initialize optimized prefetching
  const { prefetchImmediate, setupIntersectionObserver, prefetchOnHover } =
    useBlogPrefetch()

  // Prefetch top posts immediately when filtered posts change
  useEffect(() => {
    if (filteredPosts.length > 0) {
      prefetchImmediate(filteredPosts, 3)
    }
  }, [filteredPosts, prefetchImmediate])

  const handleTagClick = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    )
  }

  const clearFilters = () => {
    setSortBy("newest")
    setReadFilter("all")
    setSelectedTags([])
    setSearchQuery("")
  }

  // Component for blog post item with enhanced prefetching
  const BlogPostItem = ({
    post,
    index,
  }: {
    post: BlogPostListItem
    index: number
  }) => {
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
        <div className="hidden overflow-hidden border-b border-dotted border-neutral-200 transition-all duration-300 hover:bg-white/30 md:block">
          <div className="flex gap-6 p-6">
            <div className="flex-1">
              <time className="text-muted-foreground mb-2 block text-sm">
                {post.publishedAt?.toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </time>

              <h2 className="text-foreground mb-3 text-2xl font-bold transition-colors group-hover:text-[#9153C5]">
                {post.title}
              </h2>

              {post.excerpt && (
                <p className="text-muted-foreground mb-4 line-clamp-2 leading-relaxed">
                  {post.excerpt}
                </p>
              )}

              <div className="text-muted-foreground flex items-center justify-between text-sm">
                <div className="flex items-center gap-1">
                  <svg
                    className="h-4 w-4"
                    fill="currentColor"
                    viewBox="0 0 20 20"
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
                          className="text-muted-foreground rounded bg-neutral-100 px-2 py-1 text-xs"
                        >
                          {tag.trim()}
                        </span>
                      ))}
                  </div>
                )}
              </div>
            </div>

            {post.featuredImage ? (
              <div className="relative h-40 w-60 flex-shrink-0 overflow-hidden rounded-lg">
                <Image
                  src={post.featuredImage}
                  alt={post.featuredImageAlt || post.title}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
            ) : (
              <div className="flex h-40 w-60 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#9153C5]/20 to-purple-200/50">
                <div className="text-xl font-bold text-[#9153C5]">Squib</div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Vertical Layout */}
        <div className="overflow-hidden rounded-lg border border-neutral-200 bg-white/20 transition-all duration-300 hover:border-neutral-300 hover:bg-white/40 md:hidden">
          {post.featuredImage ? (
            <div className="relative h-48">
              <Image
                src={post.featuredImage}
                alt={post.featuredImageAlt || post.title}
                fill
                className="object-cover"
              />
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center bg-gradient-to-br from-[#9153C5]/20 to-purple-200/50">
              <div className="text-2xl font-bold text-[#9153C5]">Squib</div>
            </div>
          )}

          <div className="p-6">
            {post.category && (
              <span className="mb-3 inline-block rounded-full border border-[#9153C5]/30 bg-[#9153C5]/10 px-3 py-1 text-sm text-[#9153C5]">
                {post.category}
              </span>
            )}

            <h2 className="text-foreground mb-3 line-clamp-2 text-xl font-semibold">
              {post.title}
            </h2>

            {post.excerpt && (
              <p className="text-muted-foreground mb-4 line-clamp-3">
                {post.excerpt}
              </p>
            )}

            <div className="text-muted-foreground flex items-center justify-between text-sm">
              <time dateTime={post.publishedAt?.toISOString()}>
                {post.publishedAt?.toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </time>

              {post.tags && (
                <span className="text-xs">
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
    <div className="space-y-8">
      {/* Search Bar */}
      <div className="relative mx-auto flex w-full justify-center">
        <div className="relative w-3/4 max-w-lg">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <svg
              className="text-muted-foreground h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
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
            type="text"
            placeholder="Search blog posts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-foreground placeholder-muted-foreground w-full rounded-lg border border-black bg-white/10 py-3 pr-4 pl-10 backdrop-blur-sm transition-all focus:border-black focus:ring-2 focus:ring-[#9153C5] focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex items-center pr-3 transition-colors"
            >
              <Search className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        {/* Filters Sidebar */}
        <div className="w-full lg:order-2 lg:w-80">
          <div className="space-y-6 rounded-lg bg-white/10 p-6 backdrop-blur-sm lg:sticky lg:top-8">
            {/* Sort by Time/Views */}
            <div>
              <label className="text-foreground mb-3 block text-sm font-medium">
                Sort by
              </label>
              <Select
                value={sortBy}
                onValueChange={(value: SortBy) => setSortBy(value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select sort order" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="oldest">Oldest first</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Read Time Filter */}
            <div>
              <label className="text-foreground mb-3 block text-sm font-medium">
                Read time
              </label>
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

            {/* Tags Filter */}
            <div>
              <label className="text-foreground mb-3 block text-sm font-medium">
                Choose topics
              </label>
              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => handleTagClick(tag)}
                    className={`rounded-md px-3 py-2 text-sm transition-colors ${
                      selectedTags.includes(tag)
                        ? "bg-[#9153C5] text-black"
                        : "cursor-pointer border border-gray-300 bg-white text-black hover:bg-gray-300"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 lg:order-1">
          {filteredPosts.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-muted-foreground mb-4">
                {searchQuery.trim() || selectedTags.length > 0
                  ? "No blog posts match your current filters."
                  : "No blog posts found."}
              </p>
              {(searchQuery.trim() || selectedTags.length > 0) && (
                <button
                  onClick={clearFilters}
                  className="text-[#9153C5] underline hover:text-[#9153C5]/80"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {filteredPosts.map((post, index) => (
                <BlogPostItem key={post.id} post={post} index={index} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
