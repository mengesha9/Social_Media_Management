"use client"

import React, { useState, useCallback } from "react"
import Link from "next/link"
import Logo from "@/components/interface/logo"
import HeaderButton from "./ui/header-button"
import {
  Bars3Icon,
  NewspaperIcon,
  PaperClipIcon,
  ShoppingCartIcon,
  SparklesIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline"
import { usePathname, useRouter } from "next/navigation"
import { cn } from "@/utils/ui/utils"

const links = [
  {
    icon: SparklesIcon,
    label: "Features",
    href: "/#features",
    id: "features",
  },
  {
    icon: NewspaperIcon,
    label: "About",
    href: "/#about",
    id: "about",
  },
  {
    icon: ShoppingCartIcon,
    label: "Pricing",
    href: "/#pricing",
    id: "pricing",
  },
  {
    icon: PaperClipIcon,
    label: "Docs",
    href: "/docs/get-started",
    id: null,
  },
]

const LandingNavigation = () => {
  const pathname = usePathname()
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)

  const handleMenuClick = () => {
    setIsOpen((prev) => !prev)
  }

  const handleScrollToSection = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string | null) => {
      // If it's a hash link and we're on the home page
      if (id && (pathname === "/" || pathname === "")) {
        e.preventDefault()
        const element = document.getElementById(id)
        if (element) {
          // Close mobile menu if open
          if (isOpen) {
            setIsOpen(false)
          }
          // Scroll to the element
          element.scrollIntoView({ behavior: "smooth" })
        }
      }
    },
    [pathname, isOpen]
  )

  const isMain =
    pathname === "/" ||
    pathname.startsWith("/privacy") ||
    pathname.startsWith("/terms") ||
    pathname.startsWith("/contact") ||
    pathname.startsWith("/docs")

  return (
    <div className="fixed top-0 z-50 w-full border-b bg-white shadow-sm">
      <nav className="relative mx-auto flex w-full max-w-screen-xl items-center justify-between px-4 py-6">
        <Link href="/#hero">
          <Logo className="w-25" />
        </Link>
        <ul className="absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-6 md:flex">
          {links.map(({ label, href, id }, index) => (
            <li key={index}>
              <Link
                href={href}
                className="group text-foreground-secondary text-sm font-medium hover:font-semibold"
                onClick={(e) => handleScrollToSection(e, id)}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <div
          className={cn(
            "hidden justify-end gap-2 md:flex",
            isMain ? "w-fit" : "w-[100px]"
          )}
        >
          <HeaderButton
            variant="outline"
            size="sm"
            hoverEffect={false}
            shadowEffect={false}
            className="shadow-sm hover:shadow-md"
            action="link"
            href="/accounts/sign-in"
          >
            Login
          </HeaderButton>
          <HeaderButton
            variant="primary"
            size="sm"
            hoverEffect={false}
            shadowEffect={false}
            className="shadow-sm hover:shadow-md"
            action="link"
            href="/accounts/sign-up"
          >
            Sign up
          </HeaderButton>
        </div>
        {/* Mobile menu */}
        <div className="md:hidden">
          <HeaderButton
            variant="outline"
            size="icon"
            hoverEffect={false}
            shadowEffect={false}
            onClick={handleMenuClick}
          >
            {isOpen ? (
              <XMarkIcon className="h-5 w-5" />
            ) : (
              <Bars3Icon className="h-5 w-5" />
            )}
          </HeaderButton>
        </div>
        <div
          className={`absolute top-full left-0 mt-px h-screen w-full bg-black/50 transition-opacity duration-300 ${
            isOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
          onClick={handleMenuClick}
        >
          <ul
            className={`bg-background flex origin-top flex-col px-4 shadow-sm transition-all duration-500 ease-in-out ${
              isOpen
                ? "scale-y-100 transform-none opacity-100"
                : "-translate-y-5 scale-y-0 opacity-0"
            }`}
          >
            {links.map(({ icon, label, href, id }, index) => (
              <li key={index}>
                <Link
                  href={href}
                  className="flex flex-row items-center gap-2 border-b py-4"
                  onClick={(e) => handleScrollToSection(e, id)}
                >
                  {icon && React.createElement(icon, { className: "w-5 h-5" })}
                  {label}
                </Link>
              </li>
            ))}
            <li className="py-6">
              <HeaderButton
                variant="outline"
                size="md"
                action="link"
                href="/accounts/sign-in"
                hoverEffect={false}
                shadowEffect={false}
                className="w-full justify-center"
              >
                Login
              </HeaderButton>
              <HeaderButton
                variant="primary"
                size="md"
                action="link"
                href="/accounts/sign-up"
                hoverEffect={false}
                shadowEffect={false}
                className="mt-4 w-full justify-center"
              >
                Sign up
              </HeaderButton>
            </li>
          </ul>
        </div>
      </nav>
    </div>
  )
}

export default LandingNavigation
