"use client"

import HoverArrow from "@/components/custom/hover-arrow"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { createClient } from "@/lib/supabase/client"
import {
  AppWindowMac,
  BotIcon,
  BriefcaseIcon,
  BringToFront,
  Building2Icon,
  ChevronRight,
  Ellipsis,
  Gift,
  Layers,
  LayoutGridIcon,
  Library,
  LogsIcon,
  Settings,
  SquaresExclude,
  Users,
  WrenchIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import HelpSupportPopup from "./help-support-popup"

export default function DashboardNavLinks() {
  const pathname = usePathname()
  const containerRef = useRef<HTMLDivElement>(null)
  const selectorRef = useRef<HTMLDivElement>(null)
  const [errorCount, setErrorCount] = useState(0)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isInOrganization, setIsInOrganization] = useState(false)
  const [canManageTeam, setCanManageTeam] = useState(false)
  const organizationContentRef = useRef<HTMLDivElement>(null)
  const agentsContentRef = useRef<HTMLDivElement>(null)
  // Determine which accordions should be forced open based on current path
  const isOnOrganizationPage = pathname?.startsWith("/dashboard/organization")
  const isOnAgentsPage =
    pathname?.startsWith("/dashboard/agents") ||
    pathname?.startsWith("/dashboard/knowledge") ||
    pathname?.startsWith("/dashboard/logs")
  const isOnSettingsPage =
    pathname?.startsWith("/dashboard/settings") || pathname?.startsWith("/dashboard/referrals")

  const repositionSelector = (yOffset?: number) => {
    if (!containerRef.current || !selectorRef.current) return
    const activeLink = containerRef.current.querySelector(`#active-link`) as HTMLAnchorElement
    if (!activeLink) return
    if (yOffset) {
      selectorRef.current.style.top = `${activeLink.offsetTop + yOffset}px`
      return
    }
    selectorRef.current.style.opacity = "1"
    selectorRef.current.style.width = `${activeLink.offsetWidth}px`
    selectorRef.current.style.height = `${activeLink.offsetHeight}px`
    selectorRef.current.style.left = `${activeLink.offsetLeft}px`
    selectorRef.current.style.top = `${activeLink.offsetTop}px`
  }
  // Check if user is in organization
  useEffect(() => {
    const checkUserOrganization = async () => {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData?.user) {
        return
      }
      if (!userData.user.user_metadata.agency_id) {
        setIsInOrganization(false)
        setCanManageTeam(false)
      } else {
        setIsInOrganization(true)
        // Check if user can manage team (owner or admin)
        try {
          const response = await fetch("/api/user/team-access")
          if (response.ok) {
            const data = await response.json()
            setCanManageTeam(data.canManageTeam || false)
          }
        } catch (error) {
          setCanManageTeam(false)
        }
      }
    }
    checkUserOrganization()
  }, [])

  // for window resize, debounced by 150ms
  useEffect(() => {
    let timeout: NodeJS.Timeout | null = null

    const handleResize = () => {
      if (timeout) clearTimeout(timeout)
      timeout = setTimeout(repositionSelector, 150)
    }

    window.addEventListener("resize", handleResize)
    return () => {
      if (timeout) clearTimeout(timeout)
      window.removeEventListener("resize", handleResize)
    }
  }, [])

  useEffect(() => {
    repositionSelector()
  }, [pathname])

  // Fetch error count for all agents
  useEffect(() => {
    const fetchErrorCount = async () => {
      try {
        const url = new URL("/api/errors", window.location.origin)
        url.searchParams.set("errorCount", "true")

        const res = await fetch(url, { method: "GET" })
        if (res.ok) {
          const { data } = await res.json()
          setErrorCount(data?.errorCount || 0)
        }
      } catch (err) {
        console.error("[ErrorCountBadge] Error fetching error count:", err)
      }
    }

    fetchErrorCount()

    // Set up realtime subscription for error count updates
    const supabase = createClient()
    const channel = supabase
      .channel("error-count-badge")
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to INSERT and DELETE events
          schema: "agents",
          table: "agent_user_logs",
        },
        () => {
          // Re-fetch the error count whenever any error is inserted or deleted
          fetchErrorCount()
        },
      )
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }, [])

  // Check if user is admin
  useEffect(() => {
    const checkUserAdmin = async () => {
      try {
        const supabase = createClient()
        const { data: userData } = await supabase.auth.getUser()

        if (!userData?.user) {
          setIsAdmin(false)
          return
        }

        const { data: dbUser } = await supabase
          .from("users")
          .select("is_admin")
          .eq("id", userData.user.id)
          .single()

        if (dbUser?.is_admin) {
          setIsAdmin(true)
        } else {
          setIsAdmin(false)
        }
      } catch (error) {
        console.error("Error checking admin status:", error)
        setIsAdmin(false)
      }
    }

    checkUserAdmin()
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
        {isInOrganization && (
          <Accordion
            onValueChange={(value) => {
              if (isOnOrganizationPage && !value) return
              if (isOnAgentsPage || isOnSettingsPage) {
                if (value) {
                  repositionSelector(organizationContentRef.current?.scrollHeight || 0)
                } else {
                  repositionSelector(-1 * (organizationContentRef.current?.scrollHeight || 0))
                }
              }
            }}
            type="single"
            collapsible={!isOnOrganizationPage}
            className=""
            value={isOnOrganizationPage ? "organization" : undefined}
          >
            <AccordionItem value="organization" className="group/accordion border-none">
              <AccordionTrigger
                className={`p-0 ${isOnOrganizationPage ? "pointer-events-none" : ""}`}
              >
                <div
                  id={isOnOrganizationPage ? "active-link" : ""}
                  className={`group z-10 flex w-full cursor-pointer items-center gap-2 rounded-md border p-0.5 transition-colors duration-75 select-none ${isOnOrganizationPage ? "border-border/60" : "hover:bg-muted/50 border-transparent"}`}
                >
                  <div
                    className={`group-hover:text-foreground text-muted-foreground flex items-center justify-center rounded-sm border border-transparent p-1.5 transition-colors duration-75`}
                  >
                    <Building2Icon className="h-5 w-5" />
                  </div>
                  <div className="flex w-full items-center justify-between pr-1.5">
                    <span
                      className={`text-muted-foreground group-hover:text-foreground text-sm font-normal`}
                    >
                      Organization
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-data-[state=open]/accordion:rotate-90" />
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent ref={organizationContentRef}>
                <div className="flex items-stretch gap-1 pt-0.5 pl-1">
                  <div className="bg-border/50 my-1.5 w-px flex-shrink-0 rounded" />
                  <div className="flex flex-grow flex-col">
                    <DashboardNavLink
                      href="/dashboard/organization/clients"
                      icon={<BriefcaseIcon className="h-4 w-4" />}
                      label="Clients"
                      pathname={pathname}
                      overrideActive
                    />
                    <DashboardNavLink
                      href="/dashboard/organization/platforms"
                      icon={<AppWindowMac className="h-4 w-4" />}
                      label="Platforms"
                      pathname={pathname}
                      overrideActive
                    />
                    <DashboardNavLink
                      href="/dashboard/organization/settings"
                      icon={<WrenchIcon className="h-4 w-4" />}
                      label="Admin"
                      pathname={pathname}
                      overrideActive
                    />
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
        <Accordion
          onValueChange={(value) => {
            if (isOnAgentsPage && !value) return
            if (isOnSettingsPage) {
              if (value) {
                repositionSelector(agentsContentRef.current?.scrollHeight || 0)
              } else {
                repositionSelector(-1 * (agentsContentRef.current?.scrollHeight || 0))
              }
            }
          }}
          type="single"
          value={isOnAgentsPage ? "agents" : undefined}
          collapsible={!isOnAgentsPage}
          className=""
        >
          <AccordionItem value="agents" className="group/accordion border-none">
            <AccordionTrigger className={`p-0 ${isOnAgentsPage ? "pointer-events-none" : ""}`}>
              <div
                id={isOnAgentsPage ? "active-link" : ""}
                className={`group z-10 flex w-full cursor-pointer items-center gap-2 rounded-md border p-0.5 transition-colors duration-75 select-none ${isOnAgentsPage ? "border-border/60" : "hover:bg-muted/50 border-transparent"}`}
              >
                <div
                  className={`group-hover:text-foreground text-muted-foreground flex items-center justify-center rounded-sm border border-transparent p-1.5 transition-colors duration-75`}
                >
                  <BotIcon className="h-5 w-5" />
                </div>
                <div className="flex w-full items-center justify-between pr-1.5">
                  <span
                    className={`text-muted-foreground group-hover:text-foreground text-sm font-normal`}
                  >
                    Agents
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-data-[state=open]/accordion:rotate-90" />
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent ref={agentsContentRef}>
              <div className="flex items-stretch gap-1 pt-0.5 pl-1">
                <div className="bg-border/50 my-1.5 w-px flex-shrink-0 rounded" />
                <div className="flex flex-grow flex-col">
                  <DashboardNavLink
                    href="/dashboard/agents"
                    icon={<BotIcon className="h-4 w-4" />}
                    label="All Agents"
                    pathname={pathname}
                    overrideActive
                  />
                  <DashboardNavLink
                    href="/dashboard/knowledge"
                    icon={<Layers className="h-4 w-4" />}
                    label="Knowledge"
                    pathname={pathname}
                    overrideActive
                  />
                  <DashboardNavLink
                    href="/dashboard/logs"
                    icon={<LogsIcon className="h-4 w-4" />}
                    label="Logs"
                    pathname={pathname}
                    overrideActive
                    badge={errorCount > 0 ? { type: "error", count: errorCount } : undefined}
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <Accordion
          defaultValue={
            pathname?.startsWith("/dashboard/settings") ||
            pathname?.startsWith("/dashboard/referrals")
              ? "settings"
              : undefined
          }
          type="single"
          value={isOnSettingsPage ? "settings" : undefined}
          collapsible={!isOnSettingsPage}
          className=""
        >
          <AccordionItem value="settings" className="group/accordion border-none">
            <AccordionTrigger className={`p-0 ${isOnSettingsPage ? "pointer-events-none" : ""}`}>
              <div
                id={isOnSettingsPage ? "active-link" : ""}
                className={`group z-10 flex w-full cursor-pointer items-center gap-2 rounded-md border p-0.5 transition-colors duration-75 select-none ${isOnSettingsPage ? "border-border/60" : "hover:bg-muted/50 border-transparent"}`}
              >
                <div
                  className={`group-hover:text-foreground text-muted-foreground flex items-center justify-center rounded-sm border border-transparent p-1.5 transition-colors duration-75`}
                >
                  <Settings className="h-5 w-5" />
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
                    icon={<SquaresExclude className="h-4 w-4" />}
                    label="Account"
                    pathname={pathname}
                    overrideActive
                  />
                  <DashboardNavLink
                    href="/dashboard/settings/subscription"
                    icon={<BringToFront className="h-4 w-4" />}
                    label="Subscription"
                    pathname={pathname}
                    overrideActive
                  />
                  {!isInOrganization && (
                    <DashboardNavLink
                      href="/dashboard/settings/platforms"
                      icon={<AppWindowMac className="h-4 w-4" />}
                      label="Platforms"
                      pathname={pathname}
                      overrideActive
                    />
                  )}
                  {canManageTeam && (
                    <DashboardNavLink
                      href="/dashboard/settings/team"
                      icon={<Users className="h-4 w-4" />}
                      label="Team Seats"
                      pathname={pathname}
                      overrideActive
                    />
                  )}
                  <DashboardNavLink
                    href="/dashboard/referrals"
                    icon={<Gift className="h-4 w-4" />}
                    label="Referrals"
                    pathname={pathname}
                    overrideActive
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <Separator className="bg-border/50 my-1.5" />
      </div>
      <div className="flex flex-col gap-0.5">
        <Separator className="bg-border/50 my-1.5" />
        {isAdmin && (
          <DashboardNavLink
            href="/dashboard/admin"
            icon={<WrenchIcon className="h-5 w-5" />}
            label="Admin"
            pathname={pathname}
          />
        )}
        <DashboardNavLink
          href="/docs"
          icon={<Library className="h-5 w-5" />}
          label="Docs"
          pathname={pathname}
        />
        <HelpSupportPopup>
          <div className="group hover:bg-muted/50 z-10 flex cursor-pointer items-center gap-2 rounded-md border border-transparent p-0.5 transition-colors duration-75 select-none">
            <div className="text-muted-foreground group-hover:text-foreground flex items-center justify-center rounded-sm border border-transparent p-1.5 transition-colors duration-75">
              <Ellipsis className="h-5 w-5" />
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
  badge?: {
    type: "error" | "warning" | "info"
    count: number
  }
}

const DashboardNavLink = ({
  href,
  icon,
  label,
  pathname,
  external,
  overrideActive,
  badge,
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
          className={`${isActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"} flex items-center gap-2 text-sm font-normal`}
        >
          {label}
          {badge && badge.count > 0 && (
            <span
              className={`inline-flex h-2 w-2 items-center justify-center rounded-full ${
                badge.type === "error"
                  ? "bg-destructive"
                  : badge.type === "warning"
                    ? "bg-yellow-500"
                    : "bg-blue-500"
              }`}
              title={`${badge.count} ${badge.type}${badge.count > 1 ? "s" : ""}`}
            />
          )}
        </span>
        {external && <HoverArrow />}
      </div>
    </Link>
  )
}

interface DisabledNavLinkProps {
  icon: React.ReactNode
  label: string
}

const DisabledNavLink = ({ icon, label }: DisabledNavLinkProps) => {
  return (
    <div className="z-10 flex cursor-not-allowed items-center gap-2 rounded-md border border-transparent p-0.5 opacity-60 select-none">
      <div className="text-muted-foreground flex items-center justify-center rounded-sm border border-transparent p-1.5">
        {icon}
      </div>
      <div className="flex w-full items-center justify-between pr-0.5">
        <span className="text-muted-foreground flex items-center gap-1.5 pr-1 text-sm font-normal">
          {label}
        </span>
        <Badge variant="default" className="h-3.5 shrink-0 px-1 py-0 text-[10px]">
          Coming Soon
        </Badge>
      </div>
    </div>
  )
}
