"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

export function SidebarLink({ href, title }: { href: string; title: string }) {
  const pathname = usePathname()
  const isActive = pathname === href

  return (
    <Link
      href={href}
      className={`flex flex-row items-center gap-3 p-2 pl-3 rounded-md border transition-all ease-in-out duration-100 ${
        isActive ? "bg-gray-50 border-gray-200" : "border-transparent"
      }`}
    >
      <span className="text-sm font-medium text-gray-700">{title}</span>
    </Link>
  )
}
