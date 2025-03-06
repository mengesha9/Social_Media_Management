"use client"

import React, { useState } from "react"
import Link from "next/link"
import Logo from "@/components/interface/logo/logo"
import Button from "./ui/button"
import {
  Bars3Icon,
  NewspaperIcon,
  PaperClipIcon,
  ShoppingCartIcon,
  SparklesIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const links = [
  {
    icon: SparklesIcon,
    label: "Features",
    href: "/#features",
  },
  { icon: NewspaperIcon, label: "About", href: "/#about" },
  {
    icon: ShoppingCartIcon,
    label: "Pricing",
    href: "/#pricing",
  },
  {
    icon: PaperClipIcon,
    label: "Docs",
    href: "/docs/get-started",
  },
]

const LandingNavigation = () => {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)

  const handleMenuClick = () => {
    setIsOpen((prev) => !prev)
  }

  const isMain = pathname === "/"

  return (
    <div className="bg-white shadow-sm fixed top-0 z-50 w-full border-b border-gray-200">
      <nav className="relative flex justify-between items-center py-6 max-w-screen-xl mx-auto w-full px-4">
        <Link href="/#hero">
          <Logo className="w-[100px]" />
        </Link>
        <ul className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 hidden md:flex gap-6 items-center">
          {links.map(({ label, href }, index) => (
            <li key={index}>
              <Link
                href={href}
                className="group text-sm text-gray-800 hover:text-[#9153C5] font-medium"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <div
          className={cn(
            "hidden md:flex gap-2 justify-end",
            isMain ? "w-fit" : "w-[100px]"
          )}
        >
          <Button
            variant="outline"
            size="sm"
            hoverEffect={false}
            shadowEffect={false}
            className="shadow-sm hover:shadow-md"
            action="link"
            href="/accounts/sign-in"
          >
            Login
          </Button>
          <Button
            variant="primary"
            size="sm"
            hoverEffect={false}
            shadowEffect={false}
            className="shadow-sm hover:shadow-md"
            action="link"
            href="/accounts/sign-up"
          >
            Sign Up
          </Button>
          {!isMain && (
            <Button
              variant="primary"
              size="sm"
              hoverEffect={false}
              shadowEffect={false}
              className="shadow-sm hover:shadow-md w-fit"
              action="link"
              href="/accounts/sign-in"
            >
              Get Started
            </Button>
          )}
        </div>
        {/* Mobile menu */}
        <div className="md:hidden">
          <Button
            variant="outline"
            size="icon"
            hoverEffect={false}
            shadowEffect={false}
            onClick={handleMenuClick}
          >
            {isOpen ? (
              <XMarkIcon className="w-5 h-5" />
            ) : (
              <Bars3Icon className="w-5 h-5" />
            )}
          </Button>
        </div>
        <div
          className={`absolute left-0 top-[100%] mt-[1px] w-full h-screen bg-black/50 transition-opacity duration-300 ${
            isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
          onClick={handleMenuClick}
        >
          <ul
            className={`flex flex-col bg-white shadow-sm px-4 transition-all duration-500 ease-in-out origin-top ${
              isOpen
                ? "transform-none opacity-100 scale-y-100"
                : "opacity-0 -translate-y-5 scale-y-0"
            }`}
          >
            {links.map(({ icon, label, href }, index) => (
              <li key={index}>
                <Link
                  href={href}
                  className="flex flex-row gap-2 items-center py-4 border-b border-gray-200"
                >
                  {icon && React.createElement(icon, { className: "w-5 h-5" })}
                  {label}
                </Link>
              </li>
            ))}
            <li className="py-6">
              <Button
                variant="outline"
                size="md"
                action="link"
                href="/accounts/sign-in"
                hoverEffect={false}
                shadowEffect={false}
                className="w-full justify-center"
              >
                Login
              </Button>
              <Button
                variant="primary"
                size="md"
                action="link"
                href="/accounts/sign-up"
                hoverEffect={false}
                shadowEffect={false}
                className="w-full justify-center mt-4"
              >
                Sign Up
              </Button>
            </li>
          </ul>
        </div>
      </nav>
    </div>
  )
}

export default LandingNavigation
