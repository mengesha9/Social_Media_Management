"use client"

import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import React, { memo, useEffect, useState } from "react"

const footerContent = {
  products: [
    { label: "Features", href: "/#features" },
    { label: "Pricing", href: "/pricing" },
  ],
  resources: [
    { label: "Docs", href: "/docs" },
    { label: "Blog", href: "/blog" },
    { label: "Guides", href: "/docs/platform-guide" },
    { label: "Help", href: "/contact" },
    { label: "Community", href: "https://discord.gg/SGzycxkwKF", external: true },
  ],
  company: [
    { label: "Contact", href: "/contact" },
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
  ],
  social: [
    {
      label: "GitHub",
      href: "https://github.com/heysquib",
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M8 1.46252C4.40875 1.46252 1.5 4.37029 1.5 7.96032C1.5 10.8356 3.36062 13.2642 5.94438 14.1251C6.26937 14.182 6.39125 13.987 6.39125 13.8165C6.39125 13.6621 6.38313 13.1504 6.38313 12.6063C4.75 12.9068 4.3275 12.2083 4.1975 11.8428C4.12437 11.6559 3.8075 11.0793 3.53125 10.9249C3.30375 10.8031 2.97875 10.5026 3.52312 10.4945C4.035 10.4863 4.40062 10.9656 4.5225 11.1605C5.1075 12.1433 6.04188 11.8671 6.41563 11.6966C6.4725 11.2742 6.64313 10.9899 6.83 10.8275C5.38375 10.665 3.8725 10.1046 3.8725 7.61919C3.8725 6.91255 4.12438 6.32775 4.53875 5.87291C4.47375 5.71046 4.24625 5.04444 4.60375 4.15099C4.60375 4.15099 5.14812 3.98042 6.39125 4.81701C6.91125 4.67081 7.46375 4.59771 8.01625 4.59771C8.56875 4.59771 9.12125 4.67081 9.64125 4.81701C10.8844 3.9723 11.4288 4.15099 11.4288 4.15099C11.7863 5.04444 11.5588 5.71046 11.4938 5.87291C11.9081 6.32775 12.16 6.90443 12.16 7.61919C12.16 10.1127 10.6406 10.665 9.19438 10.8275C9.43 11.0305 9.63313 11.4204 9.63313 12.0296C9.63313 12.8987 9.625 13.5972 9.625 13.8165C9.625 13.987 9.74687 14.1901 10.0719 14.1251C11.3622 13.6896 12.4835 12.8606 13.2779 11.7547C14.0722 10.6488 14.4997 9.32178 14.5 7.96032C14.5 4.37029 11.5913 1.46252 8 1.46252Z"
          />
        </svg>
      ),
    },
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/company/squiblabs",
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M3.5 2C2.67157 2 2 2.67157 2 3.5V12.5C2 13.3284 2.67157 14 3.5 14H12.5C13.3284 14 14 13.3284 14 12.5V3.5C14 2.67157 13.3284 2 12.5 2H3.5ZM4.74556 5.5C5.21057 5.5 5.5 5.16665 5.5 4.75006C5.49133 4.3241 5.21057 4 4.75438 4C4.29824 4 4 4.3241 4 4.75006C4 5.16665 4.28937 5.5 4.73687 5.5H4.74556ZM5.5 6.5V12H4V6.5H5.5ZM7 12H8.5V8.89479C8.5 8.89479 8.60415 7.78962 9.55208 7.78962C10.5 7.78962 10.5 9.02275 10.5 9.02275V12H12V8.8133C12 7.13837 11.25 6.5025 10.125 6.5025C9 6.5025 8.5 7.27778 8.5 7.27778V6.5025H7.00005C7.02383 7.01418 7 12 7 12Z"
          />
        </svg>
      ),
    },
    {
      label: "X",
      href: "https://x.com/PersonaBySquib",
      icon: (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M1.60022 2H5.80022L8.78759 6.16842L12.4002 2H14.0002L9.5118 7.17895L14.4002 14H10.2002L7.21285 9.83158L3.60022 14H2.00022L6.48864 8.82105L1.60022 2ZM10.8166 12.8L3.93657 3.2H5.18387L12.0639 12.8H10.8166Z"
          />
        </svg>
      ),
    },
  ],
}

const ExternalLinkIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="currentColor"
    className="ml-0.5 inline-block"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M11.5 9.75V11.25C11.5 11.3881 11.3881 11.5 11.25 11.5H4.75C4.61193 11.5 4.5 11.3881 4.5 11.25L4.5 4.75C4.5 4.61193 4.61193 4.5 4.75 4.5H6.25H7V3H6.25H4.75C3.7835 3 3 3.7835 3 4.75V11.25C3 12.2165 3.7835 13 4.75 13H11.25C12.2165 13 13 12.2165 13 11.25V9.75V9H11.5V9.75ZM8.5 3H9.25H12.2495C12.6637 3 12.9995 3.33579 12.9995 3.75V6.75V7.5H11.4995V6.75V5.56066L8.53033 8.52978L8 9.06011L6.93934 7.99945L7.46967 7.46912L10.4388 4.5H9.25H8.5V3Z"
    />
  </svg>
)

const ThemeSwitcher = () => {
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    // Only access localStorage after mount
    const savedTheme = localStorage.getItem("theme") as "light" | "dark" | "system" | null
    if (savedTheme) {
      setTheme(savedTheme)
    }
  }, [])

  const handleSetTheme = React.useCallback((newTheme: "light" | "dark" | "system") => {
    setTheme(newTheme)
    localStorage.setItem("theme", newTheme)

    // Apply theme immediately
    if (newTheme === "light") {
      document.documentElement.classList.remove("dark")
    } else if (newTheme === "dark") {
      document.documentElement.classList.add("dark")
    } else {
      // System theme
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        document.documentElement.classList.add("dark")
      } else {
        document.documentElement.classList.remove("dark")
      }
    }
  }, [])

  if (!mounted) {
    return <div className="bg-muted/10 h-[32px] w-[96px] rounded-lg" />
  }

  return (
    <div className="bg-muted/10 dark:bg-muted/5 border-border/50 inline-flex items-center gap-0.5 rounded-lg border p-0.5">
      {/* Light */}
      <button
        onClick={() => handleSetTheme("light")}
        className={`relative rounded-md p-1.5 transition-all duration-200 ${
          theme === "light"
            ? "bg-background text-foreground scale-105 shadow-sm"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/20"
        }`}
        aria-label="Light theme"
        title="Light theme"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <circle cx="8" cy="8" r="3" />
          <line x1="8" y1="1" x2="8" y2="3" />
          <line x1="8" y1="13" x2="8" y2="15" />
          <line x1="1" y1="8" x2="3" y2="8" />
          <line x1="13" y1="8" x2="15" y2="8" />
          <line x1="3.05" y1="3.05" x2="4.46" y2="4.46" />
          <line x1="11.54" y1="11.54" x2="12.95" y2="12.95" />
          <line x1="3.05" y1="12.95" x2="4.46" y2="11.54" />
          <line x1="11.54" y1="4.46" x2="12.95" y2="3.05" />
        </svg>
      </button>

      {/* System */}
      <button
        onClick={() => handleSetTheme("system")}
        className={`relative rounded-md p-1.5 transition-all duration-200 ${
          theme === "system"
            ? "bg-background text-foreground scale-105 shadow-sm"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/20"
        }`}
        aria-label="System theme"
        title="System theme"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
          <rect
            x="1"
            y="3"
            width="14"
            height="10"
            rx="1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect x="3" y="5" width="10" height="4" fill="currentColor" opacity="0.3" />
          <rect x="6" y="11" width="4" height="1" fill="currentColor" />
        </svg>
      </button>

      {/* Dark */}
      <button
        onClick={() => handleSetTheme("dark")}
        className={`relative rounded-md p-1.5 transition-all duration-200 ${
          theme === "dark"
            ? "bg-background text-foreground scale-105 shadow-sm"
            : "text-muted-foreground hover:text-foreground hover:bg-muted/20"
        }`}
        aria-label="Dark theme"
        title="Dark theme"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
          <path d="M6 .278a.768.768 0 0 1 .08.858 7.208 7.208 0 0 0-.878 3.46c0 4.021 3.278 7.277 7.318 7.277.527 0 1.04-.055 1.533-.16a.787.787 0 0 1 .81.316.733.733 0 0 1-.031.893A8.349 8.349 0 0 1 8.344 16C3.734 16 0 12.286 0 7.71 0 4.266 2.114 1.312 5.124.06A.752.752 0 0 1 6 .278z" />
        </svg>
      </button>
    </div>
  )
}

const LandingFooter = memo(() => {
  const handleScrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    if (window.location.pathname === "/") {
      e.preventDefault()
      const element = document.getElementById(sectionId)
      if (element) {
        const offset = 80 // Account for fixed navbar height
        const elementPosition = element.getBoundingClientRect().top
        const offsetPosition = elementPosition + window.scrollY - offset
        window.scrollTo({
          top: offsetPosition,
          behavior: "smooth",
        })
      }
    }
  }

  return (
    <footer className="bg-background-secondary">
      <nav aria-label="Footer">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          {/* Logo - Mobile only, centered */}
          <div className="mb-10 flex items-center justify-center md:hidden">
            <Link href="/" className="text-foreground" aria-label="Squib home">
              <SquibIcon className="w-24" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
            {/* Mobile order: Company, Resources, Social, Products */}
            {/* Desktop order: Products, Resources, Company, Social, Logo */}
            {/* Company - First on mobile, third on desktop */}
            <div className="order-1 md:order-3">
              <h2 className="text-foreground mb-4 text-sm font-semibold">Company</h2>
              <ul className="space-y-3">
                {footerContent.company.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Resources - Second on mobile, second on desktop */}
            <div className="order-2 md:order-2">
              <h2 className="text-foreground mb-4 text-sm font-semibold">Resources</h2>
              <ul className="space-y-3">
                {footerContent.resources.map((item) => (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener noreferrer" : undefined}
                      className="text-muted-foreground hover:text-foreground inline-flex items-center text-sm transition-colors"
                    >
                      {item.label}
                      {item.external && <ExternalLinkIcon />}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Social - Third on mobile, fourth on desktop */}
            <div className="order-3 md:order-4">
              <h2 className="text-foreground mb-4 text-sm font-semibold">Social</h2>
              <ul className="space-y-3">
                {footerContent.social.map((item) => (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm transition-colors"
                    >
                      {item.icon}
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Products - Fourth on mobile, first on desktop */}
            <div className="order-4 md:order-1">
              <h2 className="text-foreground mb-4 text-sm font-semibold">Products</h2>
              <ul className="space-y-3">
                {footerContent.products.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      onClick={(e) => {
                        if (item.label === "Features") {
                          handleScrollToSection(e, "features")
                        }
                      }}
                      className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Logo - Desktop only */}
            <div className="order-5 hidden items-start justify-end md:flex">
              <Link href="/" className="text-foreground" aria-label="Squib home">
                <SquibIcon className="w-20" />
              </Link>
            </div>
          </div>

          {/* Additional mobile section */}
          <div className="mt-10 flex flex-col items-center gap-4 text-center md:hidden">
            <p className="text-muted-foreground text-xs">Persona by Squib</p>
          </div>

          {/* Bottom section */}
          <div className="border-border mt-12 flex flex-col items-center justify-between gap-4 border-t pt-8 sm:flex-row">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-green-500"></span>
              <p className="text-muted-foreground text-sm">All systems normal</p>
            </div>

            <div className="flex items-center gap-8">
              <p className="text-muted-foreground text-sm">© 2025 HeySquib, Inc.</p>
              <ThemeSwitcher />
            </div>
          </div>
        </div>
      </nav>
    </footer>
  )
})

LandingFooter.displayName = "LandingFooter"

export default LandingFooter
