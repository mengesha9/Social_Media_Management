"use client"

import { useEffect, useState } from "react"

interface HeaderItem {
  id: string
  text: string
  level: number
}

interface DocsTableOfContentsProps {
  content?: string
  currentSlug?: string
}

// Function to generate ID from text (same as in markdown-content)
function generateId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim()
}

// Function to extract headers from markdown content
function extractHeaders(content: string): HeaderItem[] {
  if (!content) return []

  const lines = content.split("\n")
  const headers: HeaderItem[] = []

  for (const line of lines) {
    // Match only level 2 headers (##)
    const h2Match = line.match(/^##\s+(.+)$/)

    if (h2Match) {
      const text = h2Match[1].trim()
      const id = generateId(text)
      headers.push({
        id,
        text,
        level: 2,
      })
    }
  }

  return headers
}

export function DocsTableOfContents({ content }: DocsTableOfContentsProps) {
  const headers = extractHeaders(content || "")
  const [activeId, setActiveId] = useState<string>("")

  const handleClick = (id: string) => {
    const element = document.getElementById(id)
    if (element) {
      // Calculate position with offset for sticky header
      const elementPosition =
        element.getBoundingClientRect().top + window.scrollY
      const offsetPosition = elementPosition - 100

      window.scrollTo({
        top: offsetPosition,
        behavior: "smooth",
      })
    }
  }

  useEffect(() => {
    // Keep track of all intersecting elements
    const intersectingElements = new Set<string>()

    // Set up intersection observer to track active sections
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            intersectingElements.add(entry.target.id)
          } else {
            intersectingElements.delete(entry.target.id)
          }
        })

        // Find the topmost intersecting element
        if (intersectingElements.size > 0) {
          // Get all intersecting elements and find the one that appears first in the headers array
          const firstIntersecting = headers.find((header) =>
            intersectingElements.has(header.id)
          )
          if (firstIntersecting) {
            setActiveId(firstIntersecting.id)
          }
        }
      },
      {
        rootMargin: "-100px 0px -50% 0px", // Offset for sticky header
        threshold: 0.1,
      }
    )

    // Observe all header elements
    headers.forEach((header) => {
      const element = document.getElementById(header.id)
      if (element) {
        observer.observe(element)
      }
    })

    return () => {
      observer.disconnect()
    }
  }, [headers])

  // Don't render if no headers found
  if (headers.length === 0) {
    return null
  }

  return (
    <div className="hidden shrink-0 pr-6 pl-4 md:block md:w-48 lg:w-64">
      <div className="sticky top-36 z-40 space-y-1">
        <h3 className="text-foreground mb-4 text-sm font-semibold tracking-wide">
          On this page
        </h3>

        <nav className="space-y-1">
          <ul className="space-y-1">
            {headers.map((header) => (
              <li key={header.id} className="relative">
                {/* Active indicator line */}
                <div
                  className={`absolute top-0 bottom-0 left-0 w-0.5 rounded transition-all duration-200 ${
                    activeId === header.id ? "bg-primary" : "bg-border"
                  }`}
                />

                <button
                  onClick={() => handleClick(header.id)}
                  className={`block w-full cursor-pointer py-1 pl-3 text-left text-sm transition-all duration-200 ${
                    activeId === header.id
                      ? "text-bold font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {header.text}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}
