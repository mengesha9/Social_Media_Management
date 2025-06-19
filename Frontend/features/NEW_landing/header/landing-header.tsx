import HoverArrow from "@/components/custom/hover-arrow"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import React, { Suspense } from "react"
import LandingHeaderAuth, { SignedOutUserView } from "./landing-header-auth"

export default function LandingHeader() {
  return (
    <header className="absolute top-0 right-0 left-0 z-50 px-4 py-3">
      <nav className="mx-auto flex max-w-screen-2xl items-center justify-between">
        <SquibIcon className="h-10" />
        <div className="flex items-center gap-2">
          <Link
            href="/#features"
            className="text-muted-foreground font-display hover:text-foreground px-3 py-1 font-medium transition-colors duration-75"
          >
            Features
          </Link>
          <Link
            href="/#about"
            className="text-muted-foreground font-display hover:text-foreground px-3 py-1 font-medium transition-colors duration-75"
          >
            About
          </Link>
          <Link
            href="/contact"
            className="text-muted-foreground font-display hover:text-foreground px-3 py-1 font-medium transition-colors duration-75"
          >
            Contact
          </Link>
          <Link
            href="/docs"
            className="group text-muted-foreground font-display hover:text-foreground flex items-center gap-2 px-3 py-1 font-medium transition-colors duration-75"
          >
            Docs
            <HoverArrow />
          </Link>
        </div>
        <Suspense fallback={<SignedOutUserView />}>
          <LandingHeaderAuth />
        </Suspense>
      </nav>
    </header>
  )
}
