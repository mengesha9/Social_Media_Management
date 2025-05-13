"use client"

import Link from "next/link"
import { createElement, useRef, useState } from "react"
import HeaderButton from "../ui/header-button"
import { links } from "./landing-navigation"
import AnimatedHamburger from "@/components/custom/animated-hamburger"
import SquibIcon from "@/components/interface/squib-icon"

export default function MobileNav({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  return (
    <div className="bg-background fixed top-0 z-50 w-full border-b shadow-sm">
      <nav className="relative mx-auto flex w-full max-w-screen-xl items-center justify-between px-4 py-3">
        <Link href="/#hero" onClick={() => setIsOpen(false)}>
          <SquibIcon className="w-25" isOpen={isOpen} />
        </Link>

        <HeaderButton
          variant="outline"
          size="icon"
          hoverEffect={false}
          shadowEffect={false}
          onClick={() => setIsOpen(!isOpen)}
        >
          <AnimatedHamburger
            isOpen={isOpen}
            className="text-foreground-secondary h-6.5 w-6.5 p-0.5"
          />
        </HeaderButton>
        <div className="absolute top-full left-0 mt-px w-full">
          <div
            onClick={() => setIsOpen(false)}
            className={`${isOpen ? "opacity-100" : "pointer-events-none opacity-0"} bg-foreground/50 absolute inset-0 h-screen w-full transition-opacity duration-300`}
          />
          <nav
            ref={menuRef}
            style={{
              height: isOpen ? menuRef.current?.scrollHeight : 0,
            }}
            className={` ${isOpen ? "border-b duration-500 ease-out" : "duration-250 ease-in"} bg-background relative z-10 overflow-hidden transition-all`}
          >
            <div className="relative flex flex-col gap-4 p-4">
              {links.map(({ icon, label, href, id }, index) => (
                <Link
                  key={index}
                  href={href}
                  style={{
                    transitionDelay: isOpen
                      ? `${index * 0.05 + 0.12}s`
                      : ".24s",
                  }}
                  onClick={() => setIsOpen(false)}
                  className={` ${isOpen ? "translate-y-0 opacity-100 transition-all duration-350" : "translate-y-6 opacity-5"} flex flex-row items-center gap-2 border-b py-4`}
                >
                  {icon && createElement(icon, { className: "w-5 h-5" })}
                  {label}
                </Link>
              ))}
              <div
                style={{
                  transitionDelay: isOpen
                    ? `${links.length * 0.05 + 0.12}s`
                    : ".24s",
                }}
                className={` ${isOpen ? "translate-y-0 opacity-100 transition-all duration-350" : "translate-y-6 opacity-5"}`}
              >
                {children}
              </div>
            </div>
          </nav>
        </div>
        {/* <div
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
        </div> */}
      </nav>
    </div>
  )
}
