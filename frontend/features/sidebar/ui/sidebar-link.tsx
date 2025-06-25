"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

export function SidebarLink({ href, title }: { href: string; title: string }) {
  const pathname = usePathname()
  const isActive = pathname === href

  return (
    <Link
      href={href}
      className={`flex flex-row items-center gap-3 rounded-md border p-2 pl-3 transition-all duration-100 ease-in-out ${
        isActive ? "border-gray-200 bg-gray-50" : "border-transparent"
      }`}
    >
      <span className="text-sm font-medium text-gray-700">{title}</span>
    </Link>
  )
}
