"use client"

import { useCallback } from "react"
import Link from "next/link"

// Helper function to generate consistent slugs
const generateSlug = (text: string): string => {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "") // Remove all non-word chars except spaces and hyphens
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/-+/g, "-") // Replace multiple hyphens with single hyphen
}

// Only keep the functional component and remove the top-level hook calls
const DocsAside = () => {
  // Scroll to section function inside the component
  const scrollToSection = useCallback((slug: string) => {
    console.log("Scrolling to section:", slug)

    // Generate a normalized version of the slug for consistent matching
    const normalizedSlug = generateSlug(slug)

    // Try to find the element by ID first (using both original and normalized slug)
    const element =
      document.getElementById(slug) || document.getElementById(normalizedSlug)

    if (element) {
      // Scroll logic would go here
      element.scrollIntoView({ behavior: "smooth" })
    }
  }, [])

  // Example navigation items
  const menuItems = [
    { text: "Introduction", slug: "introduction" },
    { text: "Getting Started", slug: "getting-started" },
    { text: "Features", slug: "features" },
  ]

  return (
    <aside className="docs-aside p-4 bg-gray-50">
      <h2 className="text-lg font-semibold mb-4">Documentation</h2>
      <nav className="docs-navigation">
        <ul className="space-y-2">
          {menuItems.map((item, index) => (
            <li key={index}>
              <Link
                href={`#${item.slug}`}
                onClick={(e) => {
                  e.preventDefault()
                  scrollToSection(item.slug)
                }}
                className="text-blue-600 hover:text-blue-800"
              >
                {item.text}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}

export default DocsAside
