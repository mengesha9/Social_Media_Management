"use client"

import { useEffect, useState } from "react"

type TableOfContentsProps = {
  content: string
}

type Heading = {
  id: string
  text: string
  level: number
}

export function TableOfContents({ content }: TableOfContentsProps) {
  const [headings, setHeadings] = useState<Heading[]>([])
  const [activeId, setActiveId] = useState<string>("")
  const [debouncedActiveId, setDebouncedActiveId] = useState<string>("")

  useEffect(() => {
    // Wait for content to be rendered, then extract headings
    const timer = setTimeout(() => {
      const articleElement = document.getElementById("article-content")
      if (!articleElement) return

      const headingElements = articleElement.querySelectorAll("h2")
      const extractedHeadings: Heading[] = []

      headingElements.forEach((heading) => {
        const level = parseInt(heading.tagName.charAt(1))
        const text = heading.textContent?.trim() || ""

        // Use the existing ID from the heading, or create one if missing
        let id = heading.id
        if (!id) {
          // Create a URL-friendly ID from the heading text
          id = text
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "")
          heading.id = id
        }

        if (text && id) {
          extractedHeadings.push({
            id,
            text,
            level,
          })
        }
      })

      setHeadings(extractedHeadings)
    }, 100)

    return () => clearTimeout(timer)
  }, [content])

  useEffect(() => {
    if (headings.length === 0) return

    // Set up intersection observer to track active heading
    const observer = new IntersectionObserver(
      (entries: IntersectionObserverEntry[]) => {
        // Process all entries to find the best candidate
        const intersectingEntries = entries.filter((entry) => entry.isIntersecting)

        if (intersectingEntries.length > 0) {
          // If we have intersecting entries, pick the one with highest intersection ratio
          const mostVisibleEntry = intersectingEntries.reduce((prev, current) => {
            return current.intersectionRatio > prev.intersectionRatio ? current : prev
          })
          setActiveId(mostVisibleEntry.target.id)
        } else {
          // If no entries are intersecting, find the closest one above the viewport
          const allEntries = entries.sort((a, b) => {
            return a.boundingClientRect.top - b.boundingClientRect.top
          })

          // Find the last entry that's above the middle of the viewport
          const viewportMiddle = window.innerHeight / 2
          let closestEntry = allEntries[0]

          for (const entry of allEntries) {
            if (entry.boundingClientRect.top < viewportMiddle) {
              closestEntry = entry
            } else {
              break
            }
          }

          if (closestEntry) {
            setActiveId(closestEntry.target.id)
          }
        }
      },
      {
        rootMargin: "-20% 0px -70% 0px",
        threshold: [0, 0.1, 0.5, 0.9, 1],
      },
    )

    // Observe all headings
    headings.forEach(({ id }) => {
      const element = document.getElementById(id)
      if (element) {
        observer.observe(element)
      }
    })

    return () => observer.disconnect()
  }, [headings])

  // Debounce the activeId update
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedActiveId(activeId)
    }, 100) // 100ms debounce delay

    return () => clearTimeout(handler)
  }, [activeId])

  const handleClick = (id: string) => {
    const element = document.getElementById(id)
    if (element) {
      // Check if we're on a large screen (768px and above)
      const isLargeScreen = window.innerWidth >= 768

      if (isLargeScreen) {
        // Calculate position with offset for navbar for large screens
        const elementPosition = element.getBoundingClientRect().top + window.scrollY
        const offsetPosition = elementPosition - 128

        window.scrollTo({
          top: offsetPosition,
          behavior: "smooth",
        })
      } else {
        // Use default behavior for smaller screens
        element.scrollIntoView({
          behavior: "smooth",
          block: "start",
        })
      }
    }
  }

  if (headings.length === 0) {
    return (
      <div className="bg-background-secondary border-border/50 rounded-lg border p-6 shadow-sm">
        <h3 className="text-foreground mb-4 text-sm font-semibold tracking-wide uppercase">
          Table of Contents
        </h3>
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <div className="border-primary h-4 w-4 animate-spin rounded-full border-2 border-t-transparent" />
          <p>Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-background-secondary border-border/50 rounded-lg border p-6 shadow-sm">
      <h3 className="text-foreground mb-6 flex items-center gap-2 text-sm font-semibold tracking-wide uppercase">
        <svg
          className="text-primary h-4 w-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4 6h16M4 12h16M4 18h7"
          />
        </svg>
        Table of Contents
      </h3>

      <nav aria-label="Table of contents">
        <ul className="space-y-1">
          {headings.map(({ id, text, level }) => (
            <li key={id} className="relative">
              {/* Line for each section */}
              <div
                className={`absolute left-0 h-full w-0.5 rounded-full transition-all duration-300 ${
                  debouncedActiveId === id ? "bg-primary shadow-sm" : "bg-border"
                }`}
                style={{
                  top: 0,
                  bottom: 0,
                }}
                aria-hidden="true"
              />

              <button
                onClick={() => handleClick(id)}
                className={`group relative z-10 block w-full cursor-pointer rounded-md px-3 py-2 text-left text-sm transition-all duration-300 ${
                  debouncedActiveId === id
                    ? "text-foreground bg-primary/5 font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
                style={{
                  paddingLeft: `${0.75 + (level - 1) * 0.75}rem`,
                }}
                aria-current={debouncedActiveId === id ? "location" : undefined}
              >
                <span className="relative z-10 leading-relaxed">{text}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
