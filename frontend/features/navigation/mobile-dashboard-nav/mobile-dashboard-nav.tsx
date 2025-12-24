"use client"
import AnimatedHamburger from "@/components/custom/animated-hamburger"
import SquibIcon from "@/components/interface/squib-icon"
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { Separator } from "@/components/ui/separator"
import { createClient } from "@/lib/supabase/client"
import {
  AppWindowMac,
  BotIcon,
  BriefcaseIcon,
  BringToFront,
  Building2Icon,
  ChevronDown,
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
import React, { useEffect, useRef, useState } from "react"
import DarkModeToggle from "../dark-mode-toggle"
import HelpSupportPopup from "./help-support-mobile-popup"

// !! make sure to update this if you change the height of the main nav
const ANALYTICS_HEADER_HEIGHT_PX = 55

export default function MobileDashboardNav({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [bottomStickyBoundary, setBottomStickyBoundary] = useState<number | null>(null)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      if (pathname?.includes("analytics")) {
        const el = document.getElementById("analytics-mobile-header")
        if (!el) return
        const rect = el.getBoundingClientRect()
        const diff = rect.top - ANALYTICS_HEADER_HEIGHT_PX
        if (diff <= 0) {
          setBottomStickyBoundary(diff)
        } else {
          setBottomStickyBoundary(null)
        }
      } else {
        setBottomStickyBoundary(null)
      }
    }

    window.addEventListener("scroll", handleScroll)

    return () => {
      window.removeEventListener("scroll", handleScroll)
    }
  }, [pathname])

  return (
    <Drawer open={isOpen} onOpenChange={setIsOpen}>
      <nav
        style={{
          transform: `translateY(${bottomStickyBoundary || 0}px)`,
        }}
        className={`bg-background fixed top-0 left-0 z-10 flex w-full items-center justify-between gap-4 border-b px-4 py-2 shadow-lg`}
      >
        <Link href="/">
          <SquibIcon className="w-22" isOpen={false} />
        </Link>

        <DrawerTrigger className={`border-border rounded-md border p-2 shadow-sm`}>
          <AnimatedHamburger isOpen={isOpen} className="text-foreground-secondary !h-5 !w-5" />
        </DrawerTrigger>
      </nav>
      <DrawerContent className="flex h-full max-h-[75vh] flex-col">
        <DrawerHeader className="flex flex-col items-stretch gap-4 pb-0">
          <div
            style={{
              animationDelay: "0.14s",
            }}
            className="animate-pop-up-in rounded-md border p-2"
          >
            <DrawerTitle>
              <Link href="/">
                <SquibIcon className="w-22" isOpen={isOpen} />
              </Link>
            </DrawerTitle>
          </div>
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto px-4">
          <MobileDrawerLinks setIsOpen={setIsOpen} />
        </div>
        <DrawerFooter className="flex flex-col gap-2 pt-0">
          <MobileDrawerBottomLinks setIsOpen={setIsOpen} />
          <div className="flex items-center gap-2">
            {children}
            <DarkModeToggle />
          </div>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

const MobileDrawerLinks = ({ setIsOpen }: { setIsOpen: (isOpen: boolean) => void }) => {
  const pathname = usePathname()
  const splitPath = pathname?.split("/")[2]
  let tab: string
  if (splitPath === "settings") {
    tab = pathname?.split("/")[3] || "account"
  }

  const [isInOrganization, setIsInOrganization] = useState(false)
  const [isOrganizationOpen, setIsOrganizationOpen] = useState(splitPath === "organization")
  const [isAgentsOpen, setIsAgentsOpen] = useState(
    splitPath === "agents" || splitPath === "knowledge" || splitPath === "logs",
  )
  const [isSettingsOpen, setIsSettingsOpen] = useState(
    splitPath === "settings" || splitPath === "referrals",
  )
  const organizationRef = useRef<HTMLDivElement>(null)
  const [canManageTeam, setCanManageTeam] = useState(false)
  const agentsRef = useRef<HTMLDivElement>(null)
  const settingsRef = useRef<HTMLDivElement>(null)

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

  return (
    <div className="flex flex-col gap-2 pt-4">
      <Link
        href="/dashboard/overview"
        onClick={() => setIsOpen(false)}
        className={`animate-pop-up-in ${splitPath === "overview" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        style={{
          animationDelay: "0.18s",
        }}
      >
        <LayoutGridIcon className="h-5 w-5 flex-shrink-0" />
        Overview
      </Link>
      {isInOrganization && (
        <>
          <div
            onClick={() => setIsOrganizationOpen(!isOrganizationOpen)}
            className={`animate-pop-up-in ${isOrganizationOpen || splitPath === "organization" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-colors duration-200`}
            style={{
              animationDelay: "0.20s",
            }}
          >
            <Building2Icon className="h-5 w-5 flex-shrink-0" />
            Organization
            <ChevronDown
              className={`ml-auto h-4 w-4 transition-transform duration-200 ${isOrganizationOpen ? "rotate-180" : ""}`}
            />
          </div>
          <div
            ref={organizationRef}
            className="animate-pop-up-in overflow-y-hidden transition-all duration-300"
            style={{
              animationDelay: "0.22s",
              height: isOrganizationOpen ? organizationRef.current?.scrollHeight : "0px",
            }}
          >
            <Link
              href="/dashboard/organization/clients"
              onClick={() => setIsOpen(false)}
              className={`${isOrganizationOpen ? "translate-y-0 opacity-100 delay-75 duration-300" : "translate-y-4 opacity-5 duration-100"} ${pathname?.includes("/organization/clients") ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
            >
              <BriefcaseIcon className="h-4 w-4 flex-shrink-0" />
              Clients
            </Link>
            <Link
              href="/dashboard/organization/platforms"
              onClick={() => setIsOpen(false)}
              className={`${isOrganizationOpen ? "translate-y-0 opacity-100 delay-100 duration-300" : "translate-y-4 opacity-5 duration-100"} ${pathname?.includes("/organization/platforms") ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
            >
              <AppWindowMac className="h-4 w-4 flex-shrink-0" />
              Platforms
            </Link>
            <Link
              href="/dashboard/organization/settings"
              onClick={() => setIsOpen(false)}
              className={`${isOrganizationOpen ? "translate-y-0 opacity-100 delay-125 duration-300" : "translate-y-4 opacity-5 duration-100"} ${pathname?.includes("/organization/settings") ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
            >
              <WrenchIcon className="h-4 w-4 flex-shrink-0" />
              Admin
            </Link>
            <Separator className="mt-2" />
          </div>
        </>
      )}
      <div
        onClick={() => setIsAgentsOpen(!isAgentsOpen)}
        className={`animate-pop-up-in ${isAgentsOpen || splitPath === "agents" || splitPath === "knowledge" || splitPath === "logs" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-colors duration-200`}
        style={{
          animationDelay: "0.21s",
        }}
      >
        <BotIcon className="h-5 w-5 flex-shrink-0" />
        Agents
        <ChevronDown
          className={`ml-auto h-4 w-4 transition-transform duration-200 ${isAgentsOpen ? "rotate-180" : ""}`}
        />
      </div>
      <div
        ref={agentsRef}
        className="animate-pop-up-in overflow-y-hidden transition-all duration-300"
        style={{
          animationDelay: "0.24s",
          height: isAgentsOpen ? agentsRef.current?.scrollHeight : "0px",
        }}
      >
        <Link
          href="/dashboard/agents"
          onClick={() => setIsOpen(false)}
          className={`${isAgentsOpen ? "translate-y-0 opacity-100 delay-75 duration-300" : "translate-y-4 opacity-5 duration-100"} ${splitPath === "agents" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <BotIcon className="h-4 w-4 flex-shrink-0" />
          All Agents
        </Link>
        <Link
          href="/dashboard/knowledge"
          onClick={() => setIsOpen(false)}
          className={`${isAgentsOpen ? "translate-y-0 opacity-100 delay-100 duration-300" : "translate-y-4 opacity-5 duration-100"} ${splitPath === "knowledge" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <Layers className="h-4 w-4 flex-shrink-0" />
          Knowledge
        </Link>
        <Link
          href="/dashboard/logs"
          onClick={() => setIsOpen(false)}
          className={`${isAgentsOpen ? "translate-y-0 opacity-100 delay-125 duration-300" : "translate-y-4 opacity-5 duration-100"} ${splitPath === "logs" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <LogsIcon className="h-4 w-4 flex-shrink-0" />
          Logs
        </Link>
        <Separator className="mt-2" />
      </div>
      <div
        onClick={() => setIsSettingsOpen(!isSettingsOpen)}
        className={`animate-pop-up-in ${isSettingsOpen || splitPath === "settings" || splitPath === "referrals" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-colors duration-200`}
        style={{
          animationDelay: "0.30s",
        }}
      >
        <Settings className="h-5 w-5 flex-shrink-0" />
        Settings
        <ChevronDown
          className={`ml-auto h-4 w-4 transition-transform duration-200 ${isSettingsOpen ? "rotate-180" : ""}`}
        />
      </div>
      <div
        ref={settingsRef}
        className="animate-pop-up-in overflow-y-hidden transition-all duration-300"
        style={{
          animationDelay: "0.33s",
          height: isSettingsOpen ? settingsRef.current?.scrollHeight : "0px",
        }}
      >
        <Link
          href="/dashboard/settings/account"
          onClick={() => setIsOpen(false)}
          className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-75 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "account" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <SquaresExclude className="h-5 w-5 flex-shrink-0" />
          Account
        </Link>
        <Link
          href="/dashboard/settings/subscription"
          onClick={() => setIsOpen(false)}
          className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-100 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "subscription" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <BringToFront className="h-5 w-5 flex-shrink-0" />
          Subscription
        </Link>
        {!isInOrganization && (
          <Link
            href="/dashboard/settings/platforms"
            onClick={() => setIsOpen(false)}
            className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-125 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "platforms" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
          >
            <AppWindowMac className="h-5 w-5 flex-shrink-0" />
            Platforms
          </Link>
        )}
        {canManageTeam && (
          <Link
            href="/dashboard/settings/team"
            onClick={() => setIsOpen(false)}
            className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-150 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "team" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
          >
            <Users className="h-5 w-5 flex-shrink-0" />
            Team Seats
          </Link>
        )}
        <Link
          href="/dashboard/referrals"
          onClick={() => setIsOpen(false)}
          className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-150 duration-300" : "translate-y-4 opacity-5 duration-100"} ${splitPath === "referrals" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <Gift className="h-5 w-5 flex-shrink-0" />
          Referrals
        </Link>
        <Separator className="mt-2" />
      </div>
    </div>
  )
}

const MobileDrawerBottomLinks = ({ setIsOpen }: { setIsOpen: (isOpen: boolean) => void }) => {
  const [helpDrawerOpen, setHelpDrawerOpen] = React.useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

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
    <div className="flex flex-col gap-2">
      {isAdmin && (
        <Link
          href="/admin"
          onClick={() => setIsOpen(false)}
          className={`animate-pop-up-in flex items-center gap-2 rounded-md border border-transparent px-3 py-2 transition-all`}
          style={{
            animationDelay: "0.36s",
          }}
        >
          <WrenchIcon className="h-5 w-5 flex-shrink-0" />
          Admin
        </Link>
      )}
      <Link
        href="/docs"
        onClick={() => setIsOpen(false)}
        className={`animate-pop-up-in flex items-center gap-2 rounded-md border border-transparent px-3 py-2 transition-all`}
        style={{
          animationDelay: "0.42s",
        }}
      >
        <Library className="h-5 w-5 flex-shrink-0" />
        Docs
      </Link>
      <HelpSupportPopup open={helpDrawerOpen} onOpenChange={setHelpDrawerOpen}>
        <button
          type="button"
          className={`animate-pop-up-in flex w-full items-center gap-2 rounded-md border border-transparent px-3 py-2 text-left transition-all`}
          style={{
            animationDelay: "0.45s",
          }}
          onClick={() => setHelpDrawerOpen(true)}
        >
          <Ellipsis className="h-5 w-5 flex-shrink-0" />
          Help & Support
        </button>
      </HelpSupportPopup>
    </div>
  )
}
