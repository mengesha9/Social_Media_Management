"use client"
import HoverArrow from "@/components/custom/hover-arrow"
import SquibIcon from "@/components/interface/squib-icon"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import React, { useEffect, useRef, useState } from "react"

const className = {
  button:
    "hover:bg-accent rounded-full border border-transparent hover:border-border transition-colors duration-75 px-3 py-1 text-sm font-medium",
}

export default function DesktopHeader() {
  const [isOpen, setIsOpen] = useState(false)
  const navRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const handleScroll = () => {
      if (!navRef.current) {
        return
      }
      setIsOpen(navRef.current.getBoundingClientRect().top <= 16)
    }
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const width = buttonRef.current
    ? isOpen
      ? `${buttonRef.current.scrollWidth}px`
      : `0px`
    : "0px"

  console.log(width, isOpen)

  return (
    <>
      <header className="absolute top-0 right-0 left-0 z-50 flex flex-col max-md:hidden">
        <div className="bg-background-elevated text-muted-foreground inline justify-center border-b py-2 text-center text-sm">
          This is where we put a callout for how we are new and offering a
          discount for the first cohort{" "}
          <span className="text-primary group inline-flex cursor-pointer items-center gap-1 font-medium underline">
            Call to action <HoverArrow />
          </span>
        </div>
        <nav className="mx-auto mt-4 grid w-full max-w-screen-2xl grid-cols-3 items-center px-4 lg:px-8 xl:px-12">
          <SquibIcon className="h-10" />
          <div />
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline">Sign in</Button>
            <Button hoverArrow>Get started</Button>
          </div>
        </nav>
      </header>
      <div className="sticky top-4 left-0 z-50 mt-12 -mb-12 flex w-full justify-center">
        <nav
          ref={navRef}
          className={`bg-background/75 rounded-full border p-1 backdrop-blur-md`}
        >
          <div className="relative flex items-center gap-1 overflow-hidden rounded-full">
            <Link href="/#features" className={className.button}>
              Features
            </Link>
            <Link href="/#about" className={className.button}>
              About
            </Link>
            <Link href="/contact" className={className.button}>
              Contact
            </Link>
            <Link href="/docs" className={className.button}>
              Docs
            </Link>
            <div
              style={{
                width: width,
              }}
              className="absolute -right-0 overflow-hidden rounded-full transition-all duration-300"
            >
              <Link
                href="/accounts/sign-up"
                ref={buttonRef}
                className={`group bg-muted text-foreground flex flex-shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border px-3 py-1 text-sm font-medium`}
              >
                Get started <HoverArrow />
              </Link>
            </div>
          </div>
        </nav>
      </div>
    </>
  )
}
