"use client"

import { Separator } from "@/components/ui/separator"
import { DASHBOARD_NAV_LINKS } from "@/constants/ui/dashboard-ui-constants"
import { DashboardNavLink } from "@/types/ui"
import { ExternalLinkIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"

export default function DashboardNavClient() {
  const pathName = usePathname().split("?")[0].split("/")
  const initialPathname = `/${pathName[1]}/${pathName[2]}`
  const tabSelectorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const updateTabPosition = () => {
      if (tabSelectorRef.current) {
        const selectedTab = document.getElementById(initialPathname)
        if (selectedTab) {
          tabSelectorRef.current.style.top = `${selectedTab.offsetTop - 1}px`
          tabSelectorRef.current.style.height = `${selectedTab.offsetHeight + 2}px`
          tabSelectorRef.current.style.width = `${selectedTab.offsetWidth + 2}px`
        }
      }
    }

    updateTabPosition()
    window.addEventListener("resize", updateTabPosition)

    return () => window.removeEventListener("resize", updateTabPosition)
  }, [initialPathname])

  return (
    <div className="relative flex flex-col gap-2">
      {DASHBOARD_NAV_LINKS.map((link) => (
        <ElementLink
          key={link.label}
          link={link}
          active={link.href === initialPathname}
        />
      ))}
      <div
        ref={tabSelectorRef}
        className="bg-secondary absolute -left-px z-0 rounded-md border transition-all duration-[250ms]"
      />
    </div>
  )
}
export function ElementLink({
  link,
  active,
}: {
  link: DashboardNavLink
  active: boolean
}) {
  return (
    <>
      <Link
        href={link.href}
        id={link.href.split("?")[0]}
        className={`text-foreground-secondary hover:bg-secondary hover:text-foreground relative z-10 flex flex-row items-center justify-between rounded-md border border-transparent p-2`}
      >
        <div className="flex h-fit flex-row items-center gap-2">
          <div className="h-fit w-fit">{link.icon}</div>
          <span className="text-base">{link.label}</span>
        </div>
        {link.external && <ExternalLinkIcon className="h-4 w-4" />}
      </Link>
      {link.separatorAfter && <Separator className="my-2" />}
    </>
  )
}
