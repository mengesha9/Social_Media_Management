"use client"

import AnimatedHamburger from "@/components/custom/animated-hamburger"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import { useRef, useState } from "react"
import HeaderButton from "../ui/header-button"

export default function MobileNav({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const navLinks = [
    { label: "Product", href: "/#workflow", id: "workflow" },
    { label: "Solution", href: "/#timeline", id: "timeline" },
    {
      label: "Pricing",
      href: process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" ? "/pricing-new" : "/pricing",
      id: "pricing",
    },
    { label: "Free Brand Audit", href: "/brand-audit", id: "brand-audit" },
    { label: "Blog", href: "/blog", id: "blog" },
    { label: "Docs", href: "/docs", id: "docs" },
  ]

  const handleScrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (window.location.pathname === "/") {
      e.preventDefault()
      const element = document.getElementById(id)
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
    setIsOpen(false)
  }

  return (
    <div className="bg-background border-border fixed top-0 z-50 w-full border-b shadow-sm transition-colors duration-100">
      <nav className="relative mx-auto flex w-full max-w-screen-xl items-center justify-between px-4 py-3">
        <Link href="/#hero" onClick={() => setIsOpen(false)} aria-label="Squib home">
          <SquibIcon className="w-25" isOpen={isOpen} />
        </Link>

        <HeaderButton
          variant="outline"
          size="icon"
          hoverEffect={false}
          shadowEffect={false}
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? "Close menu" : "Open menu"}
        >
          <AnimatedHamburger
            isOpen={isOpen}
            className="text-foreground-secondary h-6.5 w-6.5 p-0.5 transition-colors duration-100"
          />
        </HeaderButton>
        <div className="absolute top-full left-0 mt-px w-full">
          <div
            onClick={() => setIsOpen(false)}
            className={`${isOpen ? "opacity-100" : "pointer-events-none opacity-0"} bg-background/80 absolute inset-0 h-screen w-full backdrop-blur-sm transition-opacity duration-100`}
          />
          <nav
            ref={menuRef}
            style={{
              height: isOpen ? menuRef.current?.scrollHeight : 0,
            }}
            className={` ${isOpen ? "border-border border-b duration-500 ease-out" : "duration-250 ease-in"} bg-background relative z-10 overflow-hidden transition-[height,border]`}
          >
            <div className="relative flex flex-col gap-4 p-4">
              {navLinks.map(({ label, href, id }, index) => (
                <Link
                  key={index}
                  href={href}
                  style={{
                    transitionDelay: isOpen ? `${index * 0.05 + 0.12}s` : ".24s",
                  }}
                  onClick={(e) =>
                    id && id !== "blog" && id !== "docs" && id !== "brand-audit" && id !== "pricing"
                      ? handleScrollToSection(e, id)
                      : setIsOpen(false)
                  }
                  className={` ${isOpen ? "translate-y-0 opacity-100" : "translate-y-6 opacity-5"} border-border text-foreground-secondary hover:text-foreground flex flex-row items-center gap-2 border-b py-4 transition-[transform,opacity,color] duration-100`}
                >
                  {label}
                </Link>
              ))}
              <div
                style={{
                  transitionDelay: isOpen ? `${navLinks.length * 0.05 + 0.12}s` : ".24s",
                }}
                className={` ${isOpen ? "translate-y-0 opacity-100" : "translate-y-6 opacity-5"} transition-[transform,opacity] duration-350`}
              >
                {children}
              </div>
            </div>
          </nav>
        </div>
      </nav>
    </div>
  )
}
