"use client"

import HoverArrow from "@/components/custom/hover-arrow"
import {
  Accordion,
  AccordionTrigger,
  AccordionContent,
  AccordionItem,
} from "@/components/ui/accordion"
import { Separator } from "@/components/ui/separator"
import { UserIcon } from "@heroicons/react/24/outline"
import {
  BookIcon,
  BotIcon,
  ChevronRightIcon,
  CreditCardIcon,
  GlobeIcon,
  LayoutGridIcon,
  LockIcon,
  SettingsIcon,
  MessageSquare,
  HelpCircle,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, startTransition } from "react"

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
    <div className="flex flex-col justify-between flex-1 mt-3 lg:mt-4">
      <div className="relative z-10 flex flex-col gap-0" ref={containerRef}>
        <div
          ref={selectorRef}
          style={{
            transition:
              "width 0.2s ease-in-out, height 0.2s ease-in-out, left 0.2s ease-in-out, top 0.2s ease-in-out, opacity 0.1s 0.2s ease-in-out",
          }}
          className="bg-background-secondary absolute top-0 left-0 z-0 h-0 w-full rounded-lg opacity-0"
        />
        <DashboardNavLink
          href="/dashboard/overview"
          icon={<LayoutGridIcon />}
          label="Overview"
          pathname={pathname}
        />
        <DashboardNavLink
          href="/dashboard/agents"
          icon={<BotIcon />}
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
                className={`group z-10 flex w-full cursor-pointer items-center gap-2 rounded-lg border p-1 transition-colors duration-75 select-none ${pathname?.startsWith("/dashboard/settings") ? "border-border" : "hover:bg-muted border-transparent"}`}
              >
                <div
                  className={`group-hover:text-foreground text-muted-foreground flex items-center justify-center rounded-md border border-transparent p-2 transition-colors duration-75`}
                >
                  <SettingsIcon className="h-6 w-6" />
                </div>
                <div className="flex w-full items-center justify-between pr-2">
                  <span
                    className={`text-muted-foreground group-hover:text-foreground text-base font-medium`}
                  >
                    Settings
                  </span>
                  <ChevronRightIcon className="h-4 w-4 transition-transform duration-150 group-data-[state=open]/accordion:rotate-90" />
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="flex items-stretch gap-1 pt-1 pl-1">
                <div className="bg-border my-2 w-0.5 flex-shrink-0 rounded" />
                <div className="flex flex-grow flex-col">
                  <DashboardNavLink
                    href="/dashboard/settings/account"
                    icon={<UserIcon className="h-5 w-5" />}
                    label="Account"
                    pathname={pathname}
                    overrideActive
                  />
                  <DashboardNavLink
                    href="/dashboard/settings/subscription"
                    icon={<CreditCardIcon className="h-5 w-5" />}
                    label="Subscription"
                    pathname={pathname}
                    overrideActive
                  />
                  <DashboardNavLink
                    href="/dashboard/settings/security"
                    icon={<LockIcon className="h-5 w-5" />}
                    label="Security"
                    pathname={pathname}
                    overrideActive
                  />
                  <DashboardNavLink
                    href="/dashboard/settings/platforms"
                    icon={<GlobeIcon className="h-5 w-5" />}
                    label="Platforms"
                    pathname={pathname}
                    overrideActive
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <Separator className="my-2" />
      </div>
      <div className="flex flex-col gap-1">
        <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-purple-600/20 via-purple-500/30 to-purple-600/20 p-4">
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <h3 className="text-sm font-semibold text-foreground">
                Join our Discord
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Connect with founders, marketers, and early adopters shaping the future of AI agents
              </p>
            </div>
            <Link
              href="https://discord.gg/squib"
              target="_blank"
              className="group flex items-center justify-center gap-2 w-full rounded-full bg-purple-600 hover:bg-purple-700 px-4 py-2 text-xs font-medium text-white transition-colors"
            >
              Join Discord
              <HoverArrow className="text-white" />
            </Link>
          </div>
        </div>
        <Separator className="my-2" />
        <DashboardNavLink
          href="/docs"
          icon={<BookIcon />}
          label="Docs"
          pathname={pathname}
        />
        <DashboardNavLink
          href="/help"
          icon={<HelpCircle />}
          label="Help & Support"
          pathname={pathname}
        />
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
      className={`group z-10 flex items-center gap-2 ${overrideActive ? "rounded-md p-0.5" : "rounded-lg p-1"} border transition-colors duration-75 select-none ${
        isActive
          ? `${overrideActive ? "bg-muted" : ""} border-border`
          : "hover:bg-muted border-transparent"
      }`}
    >
      <div
        className={`flex items-center justify-center ${overrideActive ? "rounded-sm" : "rounded-md"} border p-2 transition-colors duration-75 ${isActive ? `${overrideActive ? "bg-popover" : "bg-background"} text-foreground delay-50` : "group-hover:text-foreground text-muted-foreground border-transparent"}`}
      >
        {icon}
      </div>
      <div className="flex w-full items-center justify-between pr-2">
        <span
          className={`${isActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"} font-medium`}
        >
          {label}
        </span>
        {external && <HoverArrow />}
      </div>
    </Link>
  )
}
