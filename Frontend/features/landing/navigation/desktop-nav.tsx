import Link from "next/link"
import React from "react"
import { links } from "./landing-navigation"
import DesktopNavFetch from "./desktop-nav-fetch"
import SquibIcon from "@/components/interface/squib-icon"

export default function DesktopNav() {
  return (
    <div className="fixed top-0 z-50 w-full border-b bg-white shadow-sm">
      <nav className="relative mx-auto flex w-full max-w-screen-xl items-center justify-between px-4 py-6">
        <Link href="/#hero">
          <SquibIcon className="w-25" />
        </Link>

        <ul className="absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-6 md:flex">
          {links.map(({ label, href }, index) => (
            <li key={index}>
              <Link
                href={href}
                className="group text-foreground-secondary text-sm font-medium hover:font-semibold"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden md:inline-block">
          <DesktopNavFetch />
        </div>
      </nav>
    </div>
  )
}
