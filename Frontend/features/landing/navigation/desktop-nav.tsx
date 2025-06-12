import Link from "next/link"
import React from "react"
import { links } from "./landing-navigation"
import DesktopNavFetch from "./desktop-nav-fetch"
import SquibIcon from "@/components/interface/squib-icon"
import DarkModeToggle from "@/features/navigation/dark-mode-toggle"

export default function DesktopNav() {
  return (
    <div className="bg-background fixed top-0 z-50 w-full border-b shadow-sm">
      <nav className="relative mx-auto grid w-full max-w-screen-xl grid-cols-3 items-center px-4 py-6">
        <div className="flex justify-start">
          <Link href="/#hero">
            <SquibIcon className="w-25" />
          </Link>
        </div>

        <ul className="hidden items-center justify-center gap-6 md:flex">
          {links.map(({ label, href }, index) => (
            <li key={index}>
              <Link
                href={href}
                className="group text-foreground-secondary hover:text-foreground text-sm font-medium transition-colors hover:font-semibold"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden justify-end md:flex">
          <div className="mr-6">
            <DarkModeToggle />
          </div>
          <DesktopNavFetch />
        </div>
      </nav>
    </div>
  )
}
