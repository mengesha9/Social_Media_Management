"use client"

import HoverArrow from "@/components/custom/hover-arrow"
import {
  Accordion,
  AccordionTrigger,
  AccordionContent,
  AccordionItem,
} from "@/components/ui/accordion"
import { Separator } from "@/components/ui/separator"
import {
  BookOpen,
  BotIcon,
  ChevronRight,
  CreditCard,
  Globe,
  LayoutGridIcon,
  SettingsIcon,
  HelpCircle,
  User,
  Omega,
  Sigma,
  Bolt,
  Library,
  Blend,
  Activity,
  Box,
  AppWindowMac,
  SquareStack,
  LifeBuoy,
  Book,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"
import HelpSupportPopup from "./help-support-popup"

export default function DashboardNavLinks() {
  const pathname = usePathname()
  const containerRef = useRef<HTMLDivElement>(null)
  const selectorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return
    if (!selectorRef.current) return
    const activeLink = containerRef.current.querySelector(`#active-link`) as HTMLAnchorElement
    if (!activeLink) return
    selectorRef.current.style.opacity = "1"
    selectorRef.current.style.width = `${activeLink.offsetWidth}px`
    selectorRef.current.style.height = `${activeLink.offsetHeight}px`
    selectorRef.current.style.left = `${activeLink.offsetLeft}px`
    selectorRef.current.style.top = `${activeLink.offsetTop}px`
  }, [pathname])

  // for window resize, debounced by 150ms
  useEffect(() => {
    let timeout: NodeJS.Timeout | null = null

    const handleResize = () => {
      if (timeout) clearTimeout(timeout)
      timeout = setTimeout(() => {
        if (!containerRef.current) return
        if (!selectorRef.current) return
        const activeLink = containerRef.current.querySelector(`#active-link`) as HTMLAnchorElement
        if (!activeLink) return
        selectorRef.current.style.opacity = "1"
        selectorRef.current.style.width = `${activeLink.offsetWidth}px`
        selectorRef.current.style.height = `${activeLink.offsetHeight}px`
        selectorRef.current.style.left = `${activeLink.offsetLeft}px`
        selectorRef.current.style.top = `${activeLink.offsetTop}px`
      }, 150)
    }

    window.addEventListener("resize", handleResize)
    return () => {
      if (timeout) clearTimeout(timeout)
      window.removeEventListener("resize", handleResize)
    }
  }, [])

  return (
    <div className="mt-2 flex flex-1 flex-col justify-between">
      <div className="relative z-10 flex flex-col gap-0.5" ref={containerRef}>
        <div
          ref={selectorRef}
          style={{
            transition:
              "width 0.2s ease-in-out, height 0.2s ease-in-out, left 0.2s ease-in-out, top 0.2s ease-in-out, opacity 0.1s 0.2s ease-in-out",
          }}
          className="bg-background-secondary absolute top-0 left-0 z-0 h-0 w-full rounded-md opacity-0"
        />
        <DashboardNavLink
          href="/dashboard/overview"
          icon={<LayoutGridIcon className="h-5 w-5" />}
          label="Overview"
          pathname={pathname}
        />
        <DashboardNavLink
          href="/dashboard/agents"
          icon={<BotIcon className="h-5 w-5" />}
          label="Agents"
          pathname={pathname}
        />
        <Accordion
          defaultValue={pathname?.startsWith("/dashboard/settings") ? "settings" : undefined}
          type="single"
          collapsible
          className=""
        >
          <AccordionItem value="settings" className="group/accordion border-none">
            <AccordionTrigger className="p-0">
              <div
                id={pathname?.startsWith("/dashboard/settings") ? "active-link" : ""}
                className={`group z-10 flex w-full cursor-pointer items-center gap-2 rounded-md border p-0.5 transition-colors duration-75 select-none ${pathname?.startsWith("/dashboard/settings") ? "border-border/60" : "hover:bg-muted/50 border-transparent"}`}
              >
                <div
                  className={`group-hover:text-foreground text-muted-foreground flex items-center justify-center rounded-sm border border-transparent p-1.5 transition-colors duration-75`}
                >
                  <SettingsIcon className="h-5 w-5" />
                </div>
                <div className="flex w-full items-center justify-between pr-1.5">
                  <span
                    className={`text-muted-foreground group-hover:text-foreground text-sm font-normal`}
                  >
                    Settings
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-data-[state=open]/accordion:rotate-90" />
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="flex items-stretch gap-1 pt-0.5 pl-1">
                <div className="bg-border/50 my-1.5 w-px flex-shrink-0 rounded" />
                <div className="flex flex-grow flex-col">
                  <DashboardNavLink
                    href="/dashboard/settings/account"
                    icon={<Activity className="h-4 w-4" />}
                    label="Account"
                    pathname={pathname}
                    overrideActive
                  />
                  <DashboardNavLink
                    href="/dashboard/settings/subscription"
                    icon={<SquareStack className="h-4 w-4" />}
                    label="Subscription"
                    pathname={pathname}
                    overrideActive
                  />
                  <DashboardNavLink
                    href="/dashboard/settings/platforms"
                    icon={<AppWindowMac className="h-4 w-4" />}
                    label="Platforms"
                    pathname={pathname}
                    overrideActive
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <Separator className="my-1.5 bg-border/50" />
      </div>
      <div className="flex flex-col gap-0.5">
        <Separator className="my-1.5 bg-border/50" />
        <DashboardNavLink href="/docs" icon={<Book className="h-5 w-5" />} label="Docs" pathname={pathname} />
        <HelpSupportPopup>
          <div className="group hover:bg-muted/50 z-10 flex cursor-pointer items-center gap-2 rounded-md border border-transparent p-0.5 transition-colors duration-75 select-none">
            <div className="text-muted-foreground group-hover:text-foreground flex items-center justify-center rounded-sm border border-transparent p-1.5 transition-colors duration-75">
              <LifeBuoy className="h-5 w-5" />
            </div>
            <div className="flex w-full items-center justify-between pr-1.5">
              <span className="text-muted-foreground group-hover:text-foreground text-sm font-normal">
                Help & Support
              </span>
            </div>
          </div>
        </HelpSupportPopup>
      </div>
    </div>
  )
}

interface DashboardNavLinkProps {
  href: string
  icon: React.ReactNode
  label: string
  pathname: string | null
  external?: boolean
  overrideActive?: boolean
}

const DashboardNavLink = ({
  href,
  icon,
  label,
  pathname,
  external,
  overrideActive,
}: DashboardNavLinkProps) => {
  const isActive = pathname?.startsWith(href)
  return (
    <Link
      id={isActive && !overrideActive ? "active-link" : ""}
      href={href}
      key={label}
      className={`group z-10 flex items-center gap-2 ${overrideActive ? "rounded-sm p-0.5" : "rounded-md p-0.5"} border transition-colors duration-75 select-none ${
        isActive
          ? `${overrideActive ? "bg-muted/50" : ""} border-border/60`
          : "hover:bg-muted/50 border-transparent"
      }`}
    >
      <div
        className={`flex items-center justify-center ${overrideActive ? "rounded-sm" : "rounded-sm"} border p-1.5 transition-colors duration-75 ${isActive ? `${overrideActive ? "bg-popover/50" : "bg-background"} text-foreground delay-50` : "group-hover:text-foreground text-muted-foreground border-transparent"}`}
      >
        {icon}
      </div>
      <div className="flex w-full items-center justify-between pr-1.5">
        <span
          className={`${isActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"} text-sm font-normal`}
        >
          {label}
        </span>
        {external && <HoverArrow />}
      </div>
    </Link>
  )
}
