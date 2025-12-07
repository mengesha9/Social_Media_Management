"use client"

import SquibIcon from "@/components/interface/squib-icon"
import { createClient } from "@/lib/supabase/client"
import { User } from "@supabase/supabase-js"
import Link from "next/link"
import { memo, useEffect, useState } from "react"
import HeaderButton from "../ui/header-button"

const DesktopNav = memo(function DesktopNav() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = createClient()

    // Get initial user
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
      setLoading(false)
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    let ticking = false

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setIsScrolled(window.scrollY > 0)
          ticking = false
        })
        ticking = true
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <div
      className={`fixed top-0 z-50 w-full transition-all duration-300 ${
        isScrolled ? "bg-background-secondary/80 backdrop-blur-md" : "bg-background-secondary"
      }`}
    >
      <nav className="relative mx-auto flex w-full max-w-screen-2xl items-center justify-between px-8 py-4">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center" aria-label="Squib home">
            <SquibIcon className="w-24" />
          </Link>

          <ul className="flex items-center gap-6">
            <li>
              <Link
                href="/#workflow"
                className="text-sm font-medium text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                onClick={(e) => {
                  if (window.location.pathname === "/") {
                    e.preventDefault()
                    const element = document.getElementById("workflow")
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
                }}
              >
                Product
              </Link>
            </li>
            <li>
              <Link
                href="/#timeline"
                className="text-sm font-medium text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                onClick={(e) => {
                  if (window.location.pathname === "/") {
                    e.preventDefault()
                    const element = document.getElementById("timeline")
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
                }}
              >
                Solution
              </Link>
            </li>
            {process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" ? (
              <li>
                <Link
                  href="/pricing-new"
                  className="text-sm font-medium text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                >
                  Pricing
                </Link>
              </li>
            ) : (
              <li>
                <Link
                  href="/pricing"
                  className="text-sm font-medium text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                >
                  Pricing
                </Link>
              </li>
            )}
            <li>
              <Link
                href="/blog"
                className="text-sm font-medium text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
              >
                Blog
              </Link>
            </li>
            <li>
              <Link
                href="/docs"
                className="text-sm font-medium text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
              >
                Docs
              </Link>
            </li>
            <li>
              <Link
                href="/brand-audit"
                className="text-sm text-gray-300 transition-colors hover:text-white"
              >
                Free Brand Audit
              </Link>
            </li>
          </ul>
        </div>

        <div className="flex items-center gap-4">
          {loading ? (
            // Show nothing while loading to prevent flicker
            <div className="h-9 w-32" />
          ) : user ? (
            // Show dashboard button for logged-in users
            <HeaderButton
              variant="primary"
              size="sm"
              hoverEffect={false}
              shadowEffect={false}
              className="!bg-primary hover:!bg-primary/90 !text-white"
              action="link"
              href="/dashboard/overview"
            >
              Dashboard
            </HeaderButton>
          ) : (
            // Show sign in and contact sales for logged-out users
            <>
              <Link
                href="/accounts/sign-in"
                className="text-sm font-medium text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
              >
                Sign in
              </Link>
              <HeaderButton
                variant="outline"
                size="sm"
                hoverEffect={false}
                shadowEffect={false}
                className="!border-white !bg-white !text-black hover:!bg-gray-100"
                action="link"
                href="/contact"
              >
                Contact sales
              </HeaderButton>
            </>
          )}
        </div>
      </nav>
    </div>
  )
})

DesktopNav.displayName = "DesktopNav"

export default DesktopNav
