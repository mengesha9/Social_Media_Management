"use client"
import AnimatedHamburger from "@/components/custom/animated-hamburger"
import HoverArrow from "@/components/custom/hover-arrow"
import SquibIcon from "@/components/interface/squib-icon"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import React, { useEffect, useRef, useState } from "react"

export default function LandingMobileHeaderClient({
  children,
}: {
  children: React.ReactNode
}) {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0)
    }

    handleScroll()

    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <>
      <header
        className={`fixed top-0 right-0 left-0 z-50 flex flex-col border-b border-transparent px-4 py-3 transition-all duration-200 md:hidden ${
          isScrolled || isOpen
            ? `${isOpen ? "bg-background" : "bg-background/80 backdrop-blur-sm"} border-b-border shadow-sm`
            : ""
        }`}
      >
        <div className="flex items-center justify-between">
          <SquibIcon className="h-10" />

          <Button
            size="icon"
            variant="outline"
            onClick={() => setIsOpen(!isOpen)}
          >
            <AnimatedHamburger
              isOpen={isOpen}
              className="text-foreground-secondary h-6.5 w-6.5 transition-colors duration-100"
            />
          </Button>
        </div>
        <nav
          ref={menuRef}
          style={{
            willChange: "height",
            height: isOpen ? menuRef.current?.scrollHeight : 0,
          }}
          className={` ${isOpen ? "duration-400 ease-out" : "duration-150 ease-in-out"} relative z-10 overflow-hidden transition-[height]`}
        >
          <ul className="flex flex-col pt-6">
            <Link
              href="/#features"
              className={`${isOpen ? "animate-content-down-1" : ""} hover:bg-accent flex items-center gap-2 border-b px-2 py-2 font-medium transition-colors duration-50`}
            >
              Features
            </Link>
            <Link
              className={`${isOpen ? "animate-content-down-2" : ""} hover:bg-accent flex items-center gap-2 border-b px-2 py-2 font-medium transition-colors duration-50`}
              href="/#about"
            >
              About
            </Link>
            <Link
              className={`${isOpen ? "animate-content-down-3" : ""} hover:bg-accent flex items-center gap-2 border-b px-2 py-2 font-medium transition-colors duration-50`}
              href="/contact"
            >
              Contact
            </Link>
            <Link
              className={`${isOpen ? "animate-content-down-4" : ""} group hover:bg-accent flex items-center gap-2 border-b px-2 py-2 font-medium transition-colors duration-50`}
              href="/docs"
            >
              Docs
              <HoverArrow className="ml-auto" />
            </Link>
            <div
              className={`${isOpen ? "animate-content-down-6" : ""} group pt-6 pb-2`}
              data-nav-open={isOpen}
            >
              {children}
            </div>
          </ul>
        </nav>
      </header>
      <div
        onClick={() => setIsOpen(false)}
        style={{
          willChange: "opacity",
        }}
        className={`${isOpen ? "opacity-100 duration-400" : "pointer-events-none opacity-0 duration-150"} bg-background/60 fixed top-0 left-0 z-40 h-full w-full backdrop-blur-sm transition-opacity`}
      ></div>
    </>
  )
}
