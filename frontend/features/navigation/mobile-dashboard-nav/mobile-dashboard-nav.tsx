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
import {
  BotIcon,
  ChevronDown,
  CreditCardIcon,
  LayoutGridIcon,
  LockIcon,
  SettingsIcon,
  UserIcon,
  BookIcon,
  MessageSquare,
  HelpCircle,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import React, { useEffect, useRef, useState } from "react"
import DarkModeToggle from "../dark-mode-toggle"
import MobileAgentDropdown from "../right-side-menu/mobile-agent-dropdown"
import HoverArrow from "@/components/custom/hover-arrow"

// !! make sure to update this if you change the height of the main nav
const ANALYTICS_HEADER_HEIGHT_PX = 55

export default function MobileDashboardNav({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [bottomStickyBoundary, setBottomStickyBoundary] = useState<
    number | null
  >(null)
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

        <DrawerTrigger
          className={`border-border rounded-md border p-2 shadow-sm`}
        >
          <AnimatedHamburger
            isOpen={isOpen}
            className="text-foreground-secondary !h-5 !w-5"
          />
        </DrawerTrigger>
      </nav>
      <DrawerContent className="h-full max-h-[75vh] flex flex-col">
        <DrawerHeader className="flex flex-col items-stretch gap-4 pb-0">
          <div
            style={{
              animationDelay: "0.14s",
            }}
            className="animate-pop-up-in flex items-center justify-between rounded-md border p-2"
          >
            <DrawerTitle>
              <Link href="/">
                <SquibIcon className="w-22" isOpen={isOpen} />
              </Link>
            </DrawerTitle>
            <MobileAgentDropdown />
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

const MobileDrawerLinks = ({
  setIsOpen,
}: {
  setIsOpen: (isOpen: boolean) => void
}) => {
  const pathname = usePathname()
  const splitPath = pathname?.split("/")[2]
  let tab: string
  if (splitPath === "settings") {
    tab = pathname?.split("/")[3] || "account"
  }

  const [isSettingsOpen, setIsSettingsOpen] = useState(splitPath === "settings")
  const settingsRef = useRef<HTMLDivElement>(null)

  return (
    <div className="flex flex-col gap-2">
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
      <Link
        href="/dashboard/agents"
        onClick={() => setIsOpen(false)}
        className={`animate-pop-up-in ${splitPath === "agents" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-colors duration-200`}
        style={{
          animationDelay: "0.21s",
        }}
      >
        <BotIcon className="h-5 w-5 flex-shrink-0" />
        Agents
      </Link>
      <Separator
        className="animate-pop-up-in"
        style={{
          animationDelay: "0.225s",
        }}
      />
      <div
        onClick={() => setIsSettingsOpen(!isSettingsOpen)}
        className={`animate-pop-up-in ${isSettingsOpen || splitPath === "settings" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-colors duration-200`}
        style={{
          animationDelay: "0.24s",
        }}
      >
        <SettingsIcon className="h-5 w-5 flex-shrink-0" />
        Settings
        <ChevronDown
          className={`ml-auto h-4 w-4 transition-transform duration-200 ${isSettingsOpen ? "rotate-180" : ""}`}
        />
      </div>
      <div
        ref={settingsRef}
        className="animate-pop-up-in overflow-y-hidden transition-all duration-300"
        style={{
          animationDelay: "0.27s",
          height: isSettingsOpen ? settingsRef.current?.scrollHeight : "0px",
        }}
      >
        <Link
          href="/dashboard/settings/account"
          onClick={() => setIsOpen(false)}
          className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-75 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "account" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <UserIcon className="h-5 w-5 flex-shrink-0" />
          Account
        </Link>
        <Link
          href="/dashboard/settings/subscription"
          onClick={() => setIsOpen(false)}
          className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-100 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "subscription" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <CreditCardIcon className="h-5 w-5 flex-shrink-0" />
          Subscription
        </Link>
        <Link
          href="/dashboard/settings/security"
          onClick={() => setIsOpen(false)}
          className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-125 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "security" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <LockIcon className="h-5 w-5 flex-shrink-0" />
          Security
        </Link>
        <Separator className="mt-2" />
      </div>
      <Separator
        className="animate-pop-up-in"
        style={{
          animationDelay: "0.3s",
        }}
      />
      <div
        className="animate-pop-up-in relative overflow-hidden rounded-lg bg-gradient-to-br from-purple-600/20 via-purple-500/30 to-purple-600/20 p-4 mt-2"
        style={{
          animationDelay: "0.33s",
        }}
      >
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
            onClick={() => setIsOpen(false)}
            className="group flex items-center justify-center gap-2 w-full rounded-full bg-purple-600 hover:bg-purple-700 px-4 py-2 text-xs font-medium text-white transition-colors"
          >
            Join Discord
            <HoverArrow className="text-white" />
          </Link>
        </div>
      </div>
    </div>
  )
}

const MobileDrawerBottomLinks = ({
  setIsOpen,
}: {
  setIsOpen: (isOpen: boolean) => void
}) => {
  return (
    <div className="flex flex-col gap-2">
      <Link
        href="/docs"
        onClick={() => setIsOpen(false)}
        className={`animate-pop-up-in flex items-center gap-2 rounded-md border border-transparent px-3 py-2 transition-all`}
        style={{
          animationDelay: "0.36s",
        }}
      >
        <BookIcon className="h-5 w-5 flex-shrink-0" />
        Docs
      </Link>
      <Link
        href="/help"
        onClick={() => setIsOpen(false)}
        className={`animate-pop-up-in flex items-center gap-2 rounded-md border border-transparent px-3 py-2 transition-all`}
        style={{
          animationDelay: "0.39s",
        }}
      >
        <HelpCircle className="h-5 w-5 flex-shrink-0" />
        Help & Support
      </Link>
    </div>
  )
}
