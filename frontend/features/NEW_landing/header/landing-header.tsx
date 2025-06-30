import HoverArrow from "@/components/custom/hover-arrow"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import React, { Suspense } from "react"
import LandingHeaderAuth, { SignedOutUserView } from "./landing-header-auth"
import LandingMobileHeaderClient from "./landing-mobile-header-client"
import DesktopHeader from "./desktop-header"

export default function LandingHeader() {
  return (
    <>
      <LandingMobileHeaderClient>
        <Suspense fallback={<SignedOutUserView />}>
          <LandingHeaderAuth />
        </Suspense>
      </LandingMobileHeaderClient>
      <DesktopHeader />
    </>
  )
}

const DesktopHeaderOld = () => {
  return (
    <>
      <header className="absolute top-0 right-0 left-0 z-50 px-4 py-3 max-md:hidden lg:px-8 xl:px-12">
        <nav className="mx-auto grid w-full max-w-screen-2xl grid-cols-3 items-center">
          <SquibIcon className="h-10" />
          <div className="flex items-center justify-center gap-2">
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
          <div className="flex items-center justify-end gap-2">
            <Suspense fallback={<SignedOutUserView />}>
              <LandingHeaderAuth />
            </Suspense>
          </div>
        </nav>
      </header>
    </>
  )
}
