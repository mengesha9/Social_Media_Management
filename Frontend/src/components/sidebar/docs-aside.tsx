"use client"

import Link from "next/link"
import { ContentBlock } from "@/lib/types/docs"
import { usePathname } from "next/navigation"
import { useEffect, useState, useRef } from "react"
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

  const scrollToSection = (slug: string) => {
    console.log("Scrolling to section:", slug) // Add logging for debugging

    // Generate a normalized version of the slug for consistent matching
    const normalizedSlug = generateSlug(slug)

    // Try to find the element by ID first (using both original and normalized slug)
    let element =
      document.getElementById(slug) || document.getElementById(normalizedSlug)

    // Special case for "Why Use Templates?" section
    if (
      slug === "why-use-templates" ||
      normalizedSlug === "why-use-templates"
    ) {
      // Try to find the element by ID first
      const whyUseTemplatesHeader = document.getElementById("why-use-templates")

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
        if (headerElement instanceof HTMLElement && headerElement.textContent) {
          // Generate slug from the header text for comparison
          const headerTextSlug = generateSlug(headerElement.textContent.trim())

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
    headers.forEach((header, index) => {
      if (header instanceof HTMLElement && !header.id && header.textContent) {
        const headerSlug = generateSlug(header.textContent.trim())
        if (headerSlug) {
          header.id = headerSlug
        }
      }
    })

    // Try again with the element by ID after setting IDs
    element =
      document.getElementById(slug) || document.getElementById(normalizedSlug)
    if (element instanceof HTMLElement) {
      console.log("Found element by ID after setting IDs:", slug)
      // Calculate position with offset
      const offset = 100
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

    // Try to find by text content
    for (const headerElement of Array.from(headers)) {
      if (headerElement instanceof HTMLElement && headerElement.textContent) {
        // Generate slug from the header text for comparison
        const headerTextSlug = generateSlug(headerElement.textContent.trim())

        if (headerTextSlug === normalizedSlug) {
          console.log("Found matching header by text slug:", headerTextSlug)

          // Set ID if not present
          if (!headerElement.id) {
            headerElement.id = normalizedSlug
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
          window.history.pushState({}, "", `${pathname}#${headerElement.id}`)
          return true
        }
      }
    }

    // Last resort: just scroll to an approximate position
    console.log("No matching header found, trying to scroll to position")
    const allHeaders = Array.from(headers)
    if (allHeaders.length > 0) {
      const headerIndex =
        headers.length > 1
          ? Math.min(Math.floor(headers.length * 0.2), headers.length - 1)
          : 0

      const targetHeader = allHeaders[headerIndex]
      if (targetHeader instanceof HTMLElement) {
        const offset = 100
        const elementPosition = targetHeader.getBoundingClientRect().top
        const offsetPosition = elementPosition + window.scrollY - offset

        window.scrollTo({
          top: offsetPosition,
          behavior: "smooth",
        })
        return true
      }
    }

    return false
  }

  // Special handling for "Why Use Templates?" section
  const handleWhyUseTemplatesClick = () => {
    if (
      "text" in header.content &&
      (header.content.text === "Why Use Templates?" ||
        header.content.text === "Why Use Templates")
    ) {
      // Try to find the element by ID first
      const whyUseTemplatesHeader = document.getElementById("why-use-templates")

      if (whyUseTemplatesHeader instanceof HTMLElement) {
        console.log("Found Why Use Templates header by ID in HeaderLink")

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
        if (headerElement instanceof HTMLElement && headerElement.textContent) {
          // Generate slug from the header text for comparison
          const headerTextSlug = generateSlug(headerElement.textContent.trim())

          if (headerTextSlug === "why-use-templates") {
            console.log(
              "Found Why Use Templates header by text content in HeaderLink"
            )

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

    return false
  }

  const handleClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    slug: string
  ) => {
    e.preventDefault()

    // Try special handling for Why Use Templates first
    if (
      "text" in header.content &&
      (header.content.text === "Why Use Templates?" ||
        header.content.text === "Why Use Templates")
    ) {
      if (handleWhyUseTemplatesClick()) {
        return
      }
    }

    // Fall back to regular scrollToSection
    scrollToSection(slug)
  }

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
  }, [header.content])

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
        className="w-full hover:bg-gray-50 rounded px-2 py-1 transition-colors docs-aside-header cursor-pointer-important"
        onClick={() => {
          // Try special handling for Why Use Templates first
          if (
            "text" in header.content &&
            (header.content.text === "Why Use Templates?" ||
              header.content.text === "Why Use Templates")
          ) {
            if (handleWhyUseTemplatesClick()) {
              return
            }
          }

          // Fall back to regular scrollToSection
          scrollToSection(slug)
        }}
        data-header-text={text}
        data-header-slug={slug}
        style={{ cursor: "pointer" }}
      >
        <button
          className="w-full text-left cursor-pointer-important"
          onClick={(e) => {
            e.stopPropagation()

            // Try special handling for Why Use Templates first
            if (
              "text" in header.content &&
              (header.content.text === "Why Use Templates?" ||
                header.content.text === "Why Use Templates")
            ) {
              if (handleWhyUseTemplatesClick()) {
                return
              }
            }

            // Fall back to regular scrollToSection
            scrollToSection(slug)
          }}
          style={{ cursor: "pointer" }}
        >
          <h4
            className={cn(
              "text-sm font-regular text-gray-700 hover:text-gray-900 cursor-pointer-important",
              {
                "text-gray-900 font-medium": isActive,
              }
            )}
            style={{ cursor: "pointer" }}
          >
            {text}
          </h4>
        </button>
      </div>
    )
  }
  return null
}

export default function DocsAside({ headers }: { headers: ContentBlock[] }) {
  const [activeHeader, setActiveHeader] = useState<string | null>(null)

  useEffect(() => {
    // Set IDs on all headers when the component mounts
    setTimeout(() => {
      const headerElements = document.querySelectorAll("[data-section-header]")
      console.log("Found header elements:", headerElements.length)

      // Special case for Why Use Templates section
      const allHeaders = document.querySelectorAll("h1, h2, h3, h4, h5, h6")
      let whyUseTemplatesHeader = null

      for (const header of Array.from(allHeaders)) {
        if (header instanceof HTMLElement && header.textContent) {
          // Generate slug from the header text for comparison
          const headerTextSlug = generateSlug(header.textContent.trim())

          if (headerTextSlug === "why-use-templates") {
            whyUseTemplatesHeader = header
            if (!header.id) {
              header.id = "why-use-templates"
              console.log("Set ID on Why Use Templates header")
            }
            break
          }
        }
      }

      // Special case for pricing section
      const pricingSection = document.querySelector(
        ".pricing-section, [data-section-type='pricing']"
      )
      if (pricingSection instanceof HTMLElement && !pricingSection.id) {
        pricingSection.id = "pricing"
      }

      // Try to match headers with their slugs
      if (headers && headers.length > 0) {
        headers.forEach((header) => {
          if (
            "text" in header.content &&
            "slug" in header.content &&
            header.content.text &&
            header.content.slug
          ) {
            const { text, slug } = header.content
            const normalizedSlug = generateSlug(text)

            // Find matching header element
            for (const headerElement of Array.from(headerElements)) {
              if (
                headerElement instanceof HTMLElement &&
                headerElement.textContent
              ) {
                // Generate slug from the header text for comparison
                const headerTextSlug = generateSlug(
                  headerElement.textContent.trim()
                )

                // Try exact match with normalized slugs
                if (headerTextSlug === normalizedSlug) {
                  // Set ID on the header element
                  headerElement.id = slug
                  break
                }
              }
            }
          }
        })
      }

      // Set IDs on any headers that don't have them
      headerElements.forEach((header, index) => {
        if (header instanceof HTMLElement && !header.id && header.textContent) {
          const headerSlug = generateSlug(header.textContent.trim())
          if (headerSlug) {
            header.id = headerSlug
          }
        }
      })

      if (
        headerElements.length > 0 &&
        headerElements[0] instanceof HTMLElement
      ) {
        setActiveHeader(headerElements[0].textContent || null)
      }
    }, 500) // Small delay to ensure DOM is ready

    const handleScroll = () => {
      // Add offset to account for fixed header
      const scrollPosition = window.scrollY + 150

      const headerElements = document.querySelectorAll("[data-section-header]")
      // Find the current section by checking which header is closest to the top
      // but still above the scroll position + offset
      let currentSection: HTMLElement | null = null
      let closestDistance = Number.MAX_VALUE

      for (const section of Array.from(headerElements)) {
        if (section instanceof HTMLElement) {
          const sectionTop =
            section.getBoundingClientRect().top + window.scrollY
          const distance = scrollPosition - sectionTop

          // Only consider sections that are above the current scroll position (with offset)
          // and find the one that's closest to it
          if (distance >= 0 && distance < closestDistance) {
            closestDistance = distance
            currentSection = section
          }
        }
      }

      if (currentSection && currentSection instanceof HTMLElement) {
        setActiveHeader(currentSection.textContent || null)
      } else if (
        headerElements.length > 0 &&
        headerElements[0] instanceof HTMLElement
      ) {
        // If no section is found, default to the first one
        setActiveHeader(headerElements[0].textContent || null)
      }
    }

    // Initial check
    handleScroll()

    // Add debounce to avoid excessive calculations during scroll
    let scrollTimeout: NodeJS.Timeout | null = null
    const handleScrollWithDebounce = () => {
      if (scrollTimeout) {
        clearTimeout(scrollTimeout)
      }
      scrollTimeout = setTimeout(handleScroll, 50)
    }

    window.addEventListener("scroll", handleScrollWithDebounce)
    return () => {
      window.removeEventListener("scroll", handleScrollWithDebounce)
      if (scrollTimeout) {
        clearTimeout(scrollTimeout)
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
        {headers.map((header: ContentBlock, index: number) => {
          return (
            <HeaderLink
              key={index}
              header={header}
              activeHeader={activeHeader}
            />
          )
        })}
      </div>
    </div>
  )
}
