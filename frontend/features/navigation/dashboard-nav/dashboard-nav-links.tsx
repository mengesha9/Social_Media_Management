"use client"

import HoverArrow from "@/components/custom/hover-arrow"
import {
  Accordion,
  AccordionTrigger,
  AccordionContent,
  AccordionItem,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  ChevronRight,
  Settings,
  AppWindowMac,
  Library,
  LogsIcon,
  SquaresExclude,
  BringToFront,
  Layers,
  Ellipsis,
  WrenchIcon,
  LayoutGridIcon,
  BotIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import HelpSupportPopup from "./help-support-popup"
import { createClient } from "@/lib/supabase/client"

export default function DashboardNavLinks() {
  const pathname = usePathname()
  const containerRef = useRef<HTMLDivElement>(null)
  const selectorRef = useRef<HTMLDivElement>(null)
  const [errorCount, setErrorCount] = useState(0)
  const [isAdmin, setIsAdmin] = useState(false)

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

  // Fetch error count for all agents
  useEffect(() => {
    const fetchErrorCount = async () => {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      
      if (userData?.user) {
        // Get all agents for the user
        const { data: agents } = await supabase
          .from('agents')
          .select('id')
          .eq('user_id', userData.user.id)
        
        if (agents && agents.length > 0) {
          // Fetch error count from each agent's logs using the API
          let totalErrors = 0
          
          for (const agent of agents) {
            try {
              const url = new URL("/api/errors", window.location.origin)
              url.searchParams.set("agentId", agent.id)
              url.searchParams.set("severity", "error")
              url.searchParams.set("errorCount", "true")
              
              const res = await fetch(url, { method: "GET" })
              if (res.ok) {
                const { data } = await res.json()
                if (data?.errorCount) {
                  totalErrors += data.errorCount
                }
              }
            } catch (err) {
              console.error("Error fetching error count for agent:", agent.id, err)
            }
          }
          
          setErrorCount(totalErrors)
        }
      }
    }

    fetchErrorCount()
    
    // Set up interval to refresh error count
    const interval = setInterval(fetchErrorCount, 60000) // Refresh every 60 seconds (less frequent to avoid too many API calls)
    
    return () => clearInterval(interval)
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
          .from('users')
          .select('is_admin')
          .eq('id', userData.user.id)
          .single()

        if (dbUser?.is_admin) {
          setIsAdmin(true)
        } else {
          setIsAdmin(false)
        }

      } catch (error) {
        console.error('Error checking admin status:', error)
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
        <Accordion
          defaultValue={
            pathname?.startsWith("/dashboard/agents") ||
            pathname?.startsWith("/dashboard/knowledge") ||
            pathname?.startsWith("/dashboard/logs")
              ? "agents"
              : undefined
          }
          type="single"
          collapsible
          className=""
        >
          <AccordionItem value="agents" className="group/accordion border-none">
            <AccordionTrigger className="p-0">
              <div
                id={
                  pathname?.startsWith("/dashboard/agents") ||
                  pathname?.startsWith("/dashboard/knowledge") ||
                  pathname?.startsWith("/dashboard/logs")
                    ? "active-link"
                    : ""
                }
                className={`group z-10 flex w-full cursor-pointer items-center gap-2 rounded-md border p-0.5 transition-colors duration-75 select-none ${pathname?.startsWith("/dashboard/agents") || pathname?.startsWith("/dashboard/knowledge") || pathname?.startsWith("/dashboard/logs") ? "border-border/60" : "hover:bg-muted/50 border-transparent"}`}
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
            <AccordionContent>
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
          className={`${isActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"} text-sm font-normal flex items-center gap-2`}
        >
          {label}
          {badge && badge.count > 0 && (
            <span
              className={`inline-flex items-center justify-center rounded-full h-2 w-2 ${
                badge.type === "error"
                  ? "bg-destructive"
                  : badge.type === "warning"
                  ? "bg-yellow-500"
                  : "bg-blue-500"
              }`}
              title={`${badge.count} ${badge.type}${badge.count > 1 ? 's' : ''}`}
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
    <div className="z-10 flex items-center gap-2 rounded-md p-0.5 border border-transparent opacity-60 cursor-not-allowed select-none">
      <div className="flex items-center justify-center rounded-sm border border-transparent p-1.5 text-muted-foreground">
        {icon}
      </div>
      <div className="flex w-full items-center justify-between pr-0.5">
        <span className="text-muted-foreground text-sm pr-1 font-normal flex items-center gap-1.5">
          {label}
        </span>
        <Badge variant="default" className="text-[10px] px-1 py-0 h-3.5 shrink-0">
          Coming Soon
        </Badge>
      </div>
    </div>
  )
}
