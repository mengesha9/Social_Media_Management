"use client"

import { useEffect } from "react"

export default function CursorFix() {
  useEffect(() => {
    // Function to ensure cursor is pointer for navigation elements
    const ensureCursorPointer = () => {
      // Target footer navigation elements
      const footerNavItems = document.querySelectorAll(
        ".footer-navigation a, .footer-navigation button, .footer-navigation div"
      )
      footerNavItems.forEach((item) => {
        if (item instanceof HTMLElement) {
          item.style.cursor = "pointer"
        }
      })

      // Target docs aside elements
      const docsAsideItems = document.querySelectorAll(
        ".docs-aside-header, .docs-aside-header button, .docs-aside-header h4"
      )
      docsAsideItems.forEach((item) => {
        if (item instanceof HTMLElement) {
          item.style.cursor = "pointer"
        }
      })
    }

    // Run initially
    ensureCursorPointer()

    // Set up a MutationObserver to watch for DOM changes
    const observer = new MutationObserver(ensureCursorPointer)

    // Start observing the document with the configured parameters
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    })

    // Add event listeners for mouse movement
    const handleMouseMove = (e: MouseEvent) => {
      // Get the element under the cursor
      const element = document.elementFromPoint(e.clientX, e.clientY)

      if (element) {
        // Check if the element is part of the navigation
        const isFooterNav = element.closest(".footer-navigation")
        const isDocsAside = element.closest(".docs-aside-header")

        if (isFooterNav || isDocsAside) {
          // Force cursor to be pointer
          document.body.style.cursor = "pointer"
        } else {
          // Reset cursor
          document.body.style.cursor = ""
        }
      }
    }

    document.addEventListener("mousemove", handleMouseMove)

    // Clean up
    return () => {
      observer.disconnect()
      document.removeEventListener("mousemove", handleMouseMove)
    }
  }, [])

  // This component doesn't render anything
  return null
}
