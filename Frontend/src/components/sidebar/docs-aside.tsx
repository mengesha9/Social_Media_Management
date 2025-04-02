"use client"

import { ContentBlock } from "@/lib/types/docs"
import { usePathname } from "next/navigation"
import { useEffect, useState, useRef, useCallback } from "react"
import { cn } from "@/lib/utils"

// Helper function to generate consistent slugs - must match the one in markdown-parser.ts
const generateSlug = (text: string): string => {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "") // Remove all non-word chars except spaces and hyphens
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
}

type HeaderLinkProps = {
  header: ContentBlock
  activeHeader: string | null
}

export const HeaderLink = ({ header, activeHeader }: HeaderLinkProps) => {
  const pathname = usePathname()
  const linkRef = useRef<HTMLAnchorElement>(null)

  // Wrap scrollToSection in useCallback
  const scrollToSection = useCallback(
    (slug: string) => {
      console.log("Scrolling to section:", slug) // Add logging for debugging

      // Generate a normalized version of the slug for consistent matching
      const normalizedSlug = generateSlug(slug)

      // Try to find the element by ID first (using both original and normalized slug)
      const element =
        document.getElementById(slug) || document.getElementById(normalizedSlug)

      // Special case for "Why Use Templates?" section
      if (
        slug === "why-use-templates" ||
        normalizedSlug === "why-use-templates"
      ) {
        // Try to find the element by ID first
        const whyUseTemplatesHeader =
          document.getElementById("why-use-templates")

        if (whyUseTemplatesHeader instanceof HTMLElement) {
          console.log("Found Why Use Templates header by ID")

          // Calculate position with offset
          const offset = 100
          const elementPosition =
            whyUseTemplatesHeader.getBoundingClientRect().top
          const offsetPosition = elementPosition + window.scrollY - offset

          // Scroll to the element
          window.scrollTo({
            top: offsetPosition,
            behavior: "smooth",
          })

          // Update URL hash
          window.history.pushState({}, "", `${pathname}#why-use-templates`)
          return true
        }

        // If we can't find it by ID, try to find by text content
        const allHeaders = document.querySelectorAll("h1, h2, h3, h4, h5, h6")
        for (const headerElement of Array.from(allHeaders)) {
          if (
            headerElement instanceof HTMLElement &&
            headerElement.textContent
          ) {
            // Generate slug from the header text for comparison
            const headerTextSlug = generateSlug(
              headerElement.textContent.trim()
            )

            if (headerTextSlug === "why-use-templates") {
              console.log("Found Why Use Templates header by text content")

              // Set ID if not present
              if (!headerElement.id) {
                headerElement.id = "why-use-templates"
              }

              // Calculate position with offset
              const offset = 100
              const elementPosition = headerElement.getBoundingClientRect().top
              const offsetPosition = elementPosition + window.scrollY - offset

              // Scroll to the element
              window.scrollTo({
                top: offsetPosition,
                behavior: "smooth",
              })

              // Update URL hash
              window.history.pushState({}, "", `${pathname}#why-use-templates`)
              return true
            }
          }
        }
      }

      // Special case for pricing section
      if (slug === "pricing" || normalizedSlug === "pricing") {
        const pricingHeader = document.querySelector(
          "h2[id='pricing'], h2#pricing"
        )
        if (pricingHeader instanceof HTMLElement) {
          console.log("Found pricing header by special case")

          // Calculate position with offset
          const offset = 100
          const elementPosition = pricingHeader.getBoundingClientRect().top
          const offsetPosition = elementPosition + window.scrollY - offset

          // Scroll to the element
          window.scrollTo({
            top: offsetPosition,
            behavior: "smooth",
          })

          // Update URL hash
          window.history.pushState({}, "", `${pathname}#pricing`)
          return true
        }

        // If we can't find the pricing header directly, look for the pricing section
        const pricingSection = document.querySelector(
          ".pricing-section, [data-section-type='pricing']"
        )
        if (pricingSection instanceof HTMLElement) {
          console.log("Found pricing section by special case")

          // Set ID if not present
          if (!pricingSection.id) {
            pricingSection.id = "pricing"
          }

          // Calculate position with offset
          const offset = 100
          const elementPosition = pricingSection.getBoundingClientRect().top
          const offsetPosition = elementPosition + window.scrollY - offset

          // Scroll to the element
          window.scrollTo({
            top: offsetPosition,
            behavior: "smooth",
          })

          // Update URL hash
          window.history.pushState({}, "", `${pathname}#pricing`)
          return true
        }
      }

      // If we found the element by ID, scroll to it
      if (element instanceof HTMLElement) {
        console.log("Found element by ID:", slug)
        // Calculate position with offset
        const offset = 100 // Adjust this value based on your header height
        const elementPosition = element.getBoundingClientRect().top
        const offsetPosition = elementPosition + window.scrollY - offset

        // Scroll to the element
        window.scrollTo({
          top: offsetPosition,
          behavior: "smooth",
        })

        // Update URL hash
        window.history.pushState({}, "", `${pathname}#${slug}`)
        return true
      }

      // If we didn't find by ID, try to find by data-section-header attribute and matching text
      const headers = document.querySelectorAll("[data-section-header]")
      console.log("Found headers:", headers.length)

      // Try to manually set IDs on headers if they don't have them
      headers.forEach((header) => {
        if (header instanceof HTMLElement && !header.id && header.textContent) {
          const headerSlug = generateSlug(header.textContent.trim())
          if (headerSlug) {
            header.id = headerSlug
          }
        }
      })

      return false
    },
    [pathname]
  )

  // Special handling for "Why Use Templates?" section
  const handleWhyUseTemplatesClick = useCallback(() => {
    if (
      "text" in header.content &&
      (header.content.text === "Why Use Templates?" ||
        header.content.text === "Why Use Templates")
    ) {
      return scrollToSection("why-use-templates")
    }

    return false
  }, [header.content, scrollToSection])

  // Add effect to ensure the link is clickable
  useEffect(() => {
    const linkElement = linkRef.current
    if (linkElement) {
      const handleDirectClick = (e: MouseEvent) => {
        e.preventDefault()
        if ("slug" in header.content && header.content.slug) {
          scrollToSection(header.content.slug)
        }
      }

      linkElement.addEventListener("click", handleDirectClick)

      // Ensure cursor stays as pointer
      linkElement.style.cursor = "pointer"

      // Add mouseover and mouseout event listeners to ensure cursor stays as pointer
      const handleMouseOver = () => {
        linkElement.style.cursor = "pointer"
      }

      const handleMouseOut = () => {
        linkElement.style.cursor = "pointer"
      }

      linkElement.addEventListener("mouseover", handleMouseOver)
      linkElement.addEventListener("mouseout", handleMouseOut)

      return () => {
        linkElement.removeEventListener("click", handleDirectClick)
        linkElement.removeEventListener("mouseover", handleMouseOver)
        linkElement.removeEventListener("mouseout", handleMouseOut)
      }
    }
  }, [header.content, scrollToSection, handleWhyUseTemplatesClick])

  if (
    (header.contentType === "header-1" ||
      header.contentType === "header-2" ||
      header.contentType === "header-3") &&
    header.type === "text" &&
    "text" in header.content &&
    "slug" in header.content &&
    header.content.slug
  ) {
    const { text, slug } = header.content

    // Check if this header is active by comparing text content
    const isActive =
      activeHeader === text ||
      // Also check if the text is similar but with different formatting
      (activeHeader &&
        text &&
        activeHeader.trim().toLowerCase() === text.trim().toLowerCase())

    return (
      <div
        className={cn(
          "text-sm py-1 transition-all",
          header.contentType === "header-1" && "font-medium text-gray-900",
          header.contentType === "header-2" && "pl-2 text-gray-800",
          header.contentType === "header-3" && "pl-4 text-gray-700",
          isActive && "text-blue-600 font-medium"
        )}
      >
        <a
          href={`#${slug}`}
          ref={linkRef}
          className={cn("block", isActive && "text-blue-600")}
          style={{ cursor: "pointer" }}
        >
          {text}
        </a>
      </div>
    )
  }

  return null
}

interface DocsAsideProps {
  headers: ContentBlock[]
}

const DocsAside = ({ headers }: DocsAsideProps) => {
  const [activeHeader, setActiveHeader] = useState<string | null>(null)
  // Create a useRef to store the timeout ID
  const scrollTimeoutRef = useRef<number | null>(null)

  useEffect(() => {
    const handleScroll = () => {
      if (headers.length === 0) return

      const headerElements: { el: Element; header: ContentBlock }[] = []

      // Loop through our ContentBlock headers and try to find their corresponding elements in the DOM
      headers.forEach((header) => {
        if (
          header.type === "text" &&
          "text" in header.content &&
          "slug" in header.content &&
          header.content.slug
        ) {
          const slug = header.content.slug
          const element = document.getElementById(slug)
          if (element) {
            headerElements.push({ el: element, header })
          }
        }
      })

      if (headerElements.length === 0) return

      // Sort elements by their position on the page
      headerElements.sort(
        (a, b) =>
          a.el.getBoundingClientRect().top - b.el.getBoundingClientRect().top
      )

      // Find the first element that's at or above the viewport's center point
      const viewportHeight = window.innerHeight
      const viewportCenter = viewportHeight / 3 // Use 1/3 instead of 1/2 to detect headers earlier

      let activeHeaderElement = headerElements[0] // Default to first header

      for (let i = 0; i < headerElements.length; i++) {
        const { el } = headerElements[i]
        const { top } = el.getBoundingClientRect()

        if (top <= viewportCenter) {
          activeHeaderElement = headerElements[i]
        } else {
          break
        }
      }

      if (
        activeHeaderElement &&
        activeHeaderElement.header.type === "text" &&
        "text" in activeHeaderElement.header.content
      ) {
        setActiveHeader(activeHeaderElement.header.content.text)
      }
    }

    const handleScrollWithDebounce = () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
      scrollTimeoutRef.current = window.setTimeout(handleScroll, 50)
    }

    window.addEventListener("scroll", handleScrollWithDebounce)
    return () => {
      window.removeEventListener("scroll", handleScrollWithDebounce)
      if (scrollTimeoutRef.current) {
        window.clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [headers])

  // If no headers, don't render the component
  if (!headers || headers.length === 0) {
    return null
  }

  return (
    <div className="flex flex-col gap-4">
      <h4 className="text-sm font-semibold">On this page</h4>
      <div
        className="flex flex-col gap-1 cursor-pointer-important"
        style={{ cursor: "pointer" }}
      >
        {headers.map((header: ContentBlock, index) => (
          <HeaderLink
            key={`header-link-${index}-${Math.random()}`}
            header={header}
            activeHeader={activeHeader}
          />
        ))}
      </div>
    </div>
  )
}

export default DocsAside
