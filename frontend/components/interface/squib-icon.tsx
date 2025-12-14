"use client"

import Image from "next/image"

export default function SquibIcon({
  className,
  isOpen = true,
  fasterAnimation = false,
}: {
  className: string
  isOpen?: boolean
  fasterAnimation?: boolean
}) {
  return (
    <div className={`relative ${className}`}>
      {/* Desktop logo - hidden on mobile */}
      <div className="hidden md:block">
        <Image
          src="/branding/internal/logo-desktop.svg"
          alt="Squib Logo"
          width={266}
          height={266}
          className={`h-auto w-auto transition-all dark:brightness-110 dark:invert ${
            isOpen
              ? `translate-y-0 opacity-100 delay-200 ${
                  fasterAnimation ? "duration-300" : "duration-400"
                } `
              : `translate-y-1/3 opacity-0 ${fasterAnimation ? "duration-150" : "duration-200"}`
          }`}
          priority
        />
      </div>
      {/* Mobile logo - visible on mobile */}
      <div className="block md:hidden">
        <Image
          src="/branding/internal/logo-mobile.svg"
          alt="Squib Logo"
          width={266}
          height={266}
          className={`h-auto w-auto transition-all dark:brightness-110 dark:invert ${
            isOpen
              ? `translate-y-0 opacity-100 delay-200 ${
                  fasterAnimation ? "duration-300" : "duration-400"
                } `
              : `translate-y-1/3 opacity-0 ${fasterAnimation ? "duration-150" : "duration-200"}`
          }`}
          priority
        />
      </div>
    </div>
  )
}
