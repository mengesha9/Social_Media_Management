"use client"

import { cn } from "@/lib/utils"
import { settingsLinks } from "@/new-src/constants/navigation/settings-links"
import {
  SettingsLink,
  SettingsParamPage,
} from "@/new-src/constants/navigation/types"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function SettingsMenu({
  paramPage = "account",
}: {
  paramPage?: SettingsParamPage
}) {
  const router = useRouter()

  useEffect(() => {
    if (
      !settingsLinks.some((link) => link.pageParam === paramPage) ||
      paramPage === undefined
    ) {
      router.push(`/new-dashboard/settings?page=${settingsLinks[0].pageParam}`)
    }
  }, [paramPage, router])

  return (
    <div className="flex flex-row gap-2 w-full bg-gray-50 rounded-md border border-gray-200">
      {settingsLinks.map((link) => (
        <SettingsMenuItem
          key={link.pageParam}
          link={link}
          isActive={link.pageParam === paramPage}
        />
      ))}
    </div>
  )
}

function SettingsMenuItem({
  link,
  isActive,
}: {
  link: SettingsLink
  isActive: boolean
}) {
  return (
    <Link
      href={`/new-dashboard/settings?page=${link.pageParam}`}
      className={cn(
        "text-sm font-medium flex py-1 px-3 -my-[1px] -ml-[1px] bg-transparent rounded-md border border-transparent transition-all duration-100",
        isActive ? "bg-white border-gray-200 text-gray-900" : "text-gray-500"
      )}
    >
      {link.label}
    </Link>
  )
}
