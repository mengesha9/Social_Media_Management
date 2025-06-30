import React from "react"
import DesktopNav from "./desktop-nav"
import MobileNav from "./mobile-nav"
import {
  NewspaperIcon,
  EnvelopeIcon,
  SparklesIcon,
  BookOpenIcon,
} from "@heroicons/react/24/outline"
import MobileNavAuth from "./mobile-nav-auth"
import DarkModeToggle from "@/features/navigation/dark-mode-toggle"

export const links = [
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
    icon: EnvelopeIcon,
    label: "Contact",
    href: "/contact",
    id: "contact",
  },
  {
    icon: BookOpenIcon,
    label: "Docs",
    href: "/docs",
    id: "docs",
  },
]

export default function LandingNavigation() {
  return (
    <>
      <div className="hidden md:block">
        <DesktopNav />
        <div className="fixed top-4 right-4">
          <DarkModeToggle />
        </div>
      </div>
      <div className="md:hidden">
        <MobileNav>
          <>
            <MobileNavAuth />
            <div className="mt-4">
              <DarkModeToggle />
            </div>
          </>
        </MobileNav>
      </div>
    </>
  )
}
