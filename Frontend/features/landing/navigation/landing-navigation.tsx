import React from "react"
import DesktopNav from "./desktop-nav"
import MobileNav from "./mobile-nav"
import {
  NewspaperIcon,
  PaperClipIcon,
  ShoppingCartIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline"
import MobileNavAuth from "./mobile-nav-auth"

export const links = [
  {
    icon: SparklesIcon,
    label: "Features",
    href: "#features",
    id: "features",
  },
  {
    icon: NewspaperIcon,
    label: "About",
    href: "#about",
    id: "about",
  },
  {
    icon: ShoppingCartIcon,
    label: "Pricing",
    href: "#pricing",
    id: "pricing",
  },
  {
    icon: PaperClipIcon,
    label: "Docs",
    href: "/docs/get-started",
    id: null,
  },
]

export default function LandingNavigation() {
  return (
    <>
      <div className="hidden md:block">
        <DesktopNav />
      </div>
      <div className="md:hidden">
        <MobileNav>
          <MobileNavAuth />
        </MobileNav>
      </div>
    </>
  )
}
