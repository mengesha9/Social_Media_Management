"use client"

import Logo from "@/components/interface/logo"
import { Bars3Icon } from "@heroicons/react/24/outline"
import Link from "next/link"
import { createElement, useState } from "react"
import HeaderButton from "../ui/header-button"
import { XMarkIcon } from "@heroicons/react/24/outline"
import { links } from "./landing-navigation"

export default function MobileNav({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)

  const handleScrollToSection = (
    e: React.MouseEvent<HTMLAnchorElement>,
    id: string | null
  ) => {
    e.preventDefault()
    if (id) {
      const element = document.getElementById(id)
      if (element) {
        element.scrollIntoView({ behavior: "smooth" })
      }
      setIsOpen(false)
    }
  }

  return (
    <div className="fixed top-0 z-50 w-full border-b bg-white shadow-sm">
      <nav className="relative mx-auto flex w-full max-w-screen-xl items-center justify-between px-4 py-6">
        <Link href="/#hero">
          <Logo className="w-25" />
        </Link>

        <HeaderButton
          variant="outline"
          size="icon"
          hoverEffect={false}
          shadowEffect={false}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? (
            <XMarkIcon className="h-5 w-5" />
          ) : (
            <Bars3Icon className="h-5 w-5" />
          )}
        </HeaderButton>
        <div
          className={`absolute top-full left-0 mt-px h-screen w-full bg-black/50 transition-opacity duration-300 ${
            isOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
          onClick={() => setIsOpen(!isOpen)}
        >
          <ul
            className={`bg-background flex origin-top flex-col px-4 shadow-sm transition-all duration-500 ease-in-out ${
              isOpen
                ? "scale-y-100 transform-none opacity-100"
                : "-translate-y-5 scale-y-0 opacity-0"
            }`}
          >
            {links.map(({ icon, label, href, id }, index) => (
              <li key={index}>
                <Link
                  href={href}
                  className="flex flex-row items-center gap-2 border-b py-4"
                  onClick={(e) => handleScrollToSection(e, id)}
                >
                  {icon && createElement(icon, { className: "w-5 h-5" })}
                  {label}
                </Link>
              </li>
            ))}
            {children}
          </ul>
        </div>
      </nav>
    </div>
  )
}
