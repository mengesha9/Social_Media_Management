import React from "react"
import DesktopNav from "./desktop-nav"
import MobileNav from "./mobile-nav"
import {
  EnvelopeIcon,
  SparklesIcon,
  DocumentTextIcon,
  PencilSquareIcon,
  ChartBarIcon,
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
    icon: ChartBarIcon,
    label: "Free Brand Audit",
    href: "/brand-audit",
    id: "brand-audit",
  },
  {
    icon: EnvelopeIcon,
    label: "Contact",
    href: "/contact",
    id: "contact",
  },
  {
    icon: DocumentTextIcon,
    label: "Docs",
    href: "/docs",
    id: "docs",
  },
  {
    icon: PencilSquareIcon,
    label: "Blog",
    href: "/blog",
    id: "blog",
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
