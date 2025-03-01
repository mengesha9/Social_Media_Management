"use client"

import Link from "next/link"
import { ContentBlock } from "@/lib/types/docs"
import { usePathname } from "next/navigation"
import { useEffect, useState, useRef } from "react"
import { cn } from "@/lib/utils"

type HeaderLinkProps = {
  header: ContentBlock
  activeHeader: string | null
}

export const HeaderLink = ({ header, activeHeader }: HeaderLinkProps) => {
  const pathname = usePathname()
  const linkRef = useRef<HTMLAnchorElement>(null)

  const scrollToSection = (slug: string) => {
    console.log("Scrolling to section:", slug) // Add logging for debugging

    // Try to find the element by ID
    const element = document.getElementById(slug)

    if (element) {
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
    } else {
      console.log("Element not found by ID, trying fallback")
      // Fallback: try to find by data-section-header attribute and matching text
      const headers = document.querySelectorAll("[data-section-header]")
      console.log("Found headers:", headers.length)

      // Try to manually set IDs on headers if they don't have them
      headers.forEach((header, index) => {
        if (header instanceof HTMLElement && !header.id) {
          const headerText = header.textContent?.trim() || ""
          const headerSlug = headerText
            .toLowerCase()
            .replace(/[^\w\s]/g, "")
            .replace(/\s+/g, "-")

          if (headerSlug) {
            header.id = headerSlug
          }
        }
      })

      // Try again with the element by ID after setting IDs
      const elementAfterSettingIds = document.getElementById(slug)
      if (elementAfterSettingIds) {
        console.log("Found element by ID after setting IDs:", slug)
        // Calculate position with offset
        const offset = 100
        const elementPosition =
          elementAfterSettingIds.getBoundingClientRect().top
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

      let foundHeader = false

      // First try: exact text match
      for (const headerElement of Array.from(headers)) {
        if (
          headerElement instanceof HTMLElement &&
          headerElement.textContent &&
          "text" in header.content
        ) {
          // Try exact match first
          const headerText = headerElement.textContent.trim()
          const contentText = header.content.text.trim()

          if (headerText === contentText) {
            console.log("Found matching header by exact text:", headerText)
            foundHeader = true

            // Calculate position with offset
            const offset = 100
            const elementPosition = headerElement.getBoundingClientRect().top
            const offsetPosition = elementPosition + window.scrollY - offset

            // Scroll to the element
            window.scrollTo({
              top: offsetPosition,
              behavior: "smooth",
            })

            // Update URL hash and set ID
            if (!headerElement.id) {
              headerElement.id = slug
            }
            window.history.pushState(
              {},
              "",
              `${pathname}#${headerElement.id || slug}`
            )
            return true
          }
        }
      }

      // Second try: case-insensitive match
      for (const headerElement of Array.from(headers)) {
        if (
          headerElement instanceof HTMLElement &&
          headerElement.textContent &&
          "text" in header.content
        ) {
          const headerText = headerElement.textContent.trim().toLowerCase()
          const contentText = header.content.text.trim().toLowerCase()

          if (headerText === contentText) {
            console.log(
              "Found matching header by case-insensitive text:",
              headerElement.textContent
            )
            foundHeader = true

            // Calculate position with offset
            const offset = 100
            const elementPosition = headerElement.getBoundingClientRect().top
            const offsetPosition = elementPosition + window.scrollY - offset

            // Scroll to the element
            window.scrollTo({
              top: offsetPosition,
              behavior: "smooth",
            })

            // Update URL hash and set ID
            if (!headerElement.id) {
              headerElement.id = slug
            }
            window.history.pushState(
              {},
              "",
              `${pathname}#${headerElement.id || slug}`
            )
            return true
          }
        }
      }

      // Third try: partial match
      for (const headerElement of Array.from(headers)) {
        if (
          headerElement instanceof HTMLElement &&
          headerElement.textContent &&
          "text" in header.content
        ) {
          const headerText = headerElement.textContent.trim().toLowerCase()
          const contentText = header.content.text.trim().toLowerCase()

          if (
            headerText.includes(contentText) ||
            contentText.includes(headerText)
          ) {
            console.log(
              "Found matching header by partial text:",
              headerElement.textContent
            )
            foundHeader = true

            // Calculate position with offset
            const offset = 100
            const elementPosition = headerElement.getBoundingClientRect().top
            const offsetPosition = elementPosition + window.scrollY - offset

            // Scroll to the element
            window.scrollTo({
              top: offsetPosition,
              behavior: "smooth",
            })

            // Update URL hash and set ID
            if (!headerElement.id) {
              headerElement.id = slug
            }
            window.history.pushState(
              {},
              "",
              `${pathname}#${headerElement.id || slug}`
            )
            return true
          }
        }
      }

      // Fourth try: find by header position
      if (!foundHeader) {
        console.log(
          "No matching header found by text, trying to find by position"
        )

        // Get all headers and find the one that matches the position in the sidebar
        const allHeaders = Array.from(headers)
        if (allHeaders.length > 0) {
          // Find all sidebar headers
          const sidebarHeaders = document.querySelectorAll(".docs-aside-header")
          const sidebarHeadersArray = Array.from(sidebarHeaders)

          // Find the index of the current header in the sidebar
          let headerIndex = -1
          for (let i = 0; i < sidebarHeadersArray.length; i++) {
            if (
              "text" in header.content &&
              sidebarHeadersArray[i].textContent?.includes(header.content.text)
            ) {
              headerIndex = i
              break
            }
          }

          // If we found the index, use it to find the corresponding header in the document
          if (headerIndex >= 0 && headerIndex < allHeaders.length) {
            const targetHeader = allHeaders[headerIndex]
            if (targetHeader instanceof HTMLElement) {
              console.log("Found header by position:", headerIndex)

              // Set the ID on the header element
              if (!targetHeader.id) {
                targetHeader.id = slug
              }

              const offset = 100
              const elementPosition = targetHeader.getBoundingClientRect().top
              const offsetPosition = elementPosition + window.scrollY - offset

              window.scrollTo({
                top: offsetPosition,
                behavior: "smooth",
              })

              window.history.pushState(
                {},
                "",
                `${pathname}#${targetHeader.id || slug}`
              )
              return true
            }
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
  }

  const handleClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    slug: string
  ) => {
    e.preventDefault()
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
        onClick={() => scrollToSection(slug)}
        data-header-text={text}
        data-header-slug={slug}
        style={{ cursor: "pointer" }}
      >
        <button
          className="w-full text-left cursor-pointer-important"
          onClick={() => scrollToSection(slug)}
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

            // Find matching header element
            for (const headerElement of Array.from(headerElements)) {
              if (
                headerElement instanceof HTMLElement &&
                headerElement.textContent
              ) {
                // Try exact match
                if (headerElement.textContent.trim() === text.trim()) {
                  // Set ID on the header element
                  headerElement.id = slug
                  break
                }

                // Try case-insensitive match
                if (
                  headerElement.textContent.trim().toLowerCase() ===
                  text.trim().toLowerCase()
                ) {
                  // Set ID on the header element
                  headerElement.id = slug
                  break
                }

                // Try partial match
                if (
                  headerElement.textContent
                    .trim()
                    .toLowerCase()
                    .includes(text.trim().toLowerCase()) ||
                  text
                    .trim()
                    .toLowerCase()
                    .includes(headerElement.textContent.trim().toLowerCase())
                ) {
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
        if (header instanceof HTMLElement && !header.id) {
          const headerText = header.textContent?.trim() || ""
          const headerSlug = headerText
            .toLowerCase()
            .replace(/[^\w\s]/g, "")
            .replace(/\s+/g, "-")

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
