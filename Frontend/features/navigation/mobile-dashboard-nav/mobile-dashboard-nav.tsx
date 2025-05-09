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
import Link from "next/link"
import React, { useEffect, useRef, useState } from "react"
import MobileAgentDropdown from "../right-side-menu/mobile-agent-dropdown"
import { usePathname, useSearchParams } from "next/navigation"
import { Separator } from "@/components/ui/separator"
import {
  BookOpenIcon,
  BotIcon,
  ChevronDown,
  CreditCardIcon,
  LayoutGridIcon,
  LockIcon,
  SettingsIcon,
  UserIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "@/utils/toast"
import { useToast } from "@/hooks/use-toast"
export default function MobileDashboardNav({
  children,
}: {
  children: React.ReactNode
}) {
  const { toast: toastUI } = useToast()
  const [isExpanded, setIsExpanded] = useState(true)
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    let lastScrollY = window.scrollY

    const handleScroll = () => {
      const currentScrollY = window.scrollY

      if (currentScrollY > lastScrollY) {
        // Scrolling down
        setIsExpanded(false)
      } else {
        setIsExpanded(true)
      }

      lastScrollY = currentScrollY
    }

    window.addEventListener("scroll", handleScroll)

    return () => {
      window.removeEventListener("scroll", handleScroll)
    }
  }, [])

  return (
    <Drawer open={isOpen} onOpenChange={setIsOpen}>
      <nav
        className={`${isExpanded ? "py-3 shadow-lg" : "py-0 shadow-sm"} bg-background fixed top-0 left-0 flex w-full items-center justify-between gap-4 border-b px-4 transition-all duration-300`}
        onClick={() => setIsExpanded(true)}
      >
        <Link href="/dashboard/overview">
          <SquibIcon
            className="w-22"
            isOpen={isExpanded}
            fasterAnimation={true}
          />
        </Link>
        <DrawerTrigger
          className={`${isExpanded ? "border-border shadow-sm" : "border-transparent shadow-none"} rounded-md border p-2 transition-all duration-300`}
        >
          <AnimatedHamburger
            isOpen={isOpen}
            className="text-foreground-secondary !h-5 !w-5"
          />
        </DrawerTrigger>
      </nav>
      <DrawerContent className="h-full max-h-[75vh] pb-6">
        <DrawerHeader className="flex flex-col items-stretch gap-4">
          <div
            style={{
              animationDelay: "0.14s",
            }}
            className="animate-pop-up-in flex items-center justify-between rounded-md border p-2"
          >
            <DrawerTitle>
              <Link href="/dashboard/overview">
                <SquibIcon className="w-22" isOpen={isOpen} />
              </Link>
            </DrawerTitle>
            <MobileAgentDropdown />
          </div>
          <MobileDrawerLinks setIsOpen={setIsOpen} />
          <div className="flex flex-col gap-2">
            <Button
              onClick={() =>
                toastUI({
                  title: "Test old toast",
                  description: "This is a test of the old toast",
                })
              }
            >
              Test old toast
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                toast({
                  title: "Test new toast",
                  description: "This is a test of the new toast",
                  button: {
                    label: "Test button",
                    onClick: async (id: string | number) => {
                      console.log("Test button clicked")
                      await new Promise((resolve) => setTimeout(resolve, 1000))
                      toast.dismiss(id)
                    },
                  },
                })
              }
            >
              Test new toast
            </Button>
          </div>
        </DrawerHeader>
        <DrawerFooter>{children}</DrawerFooter>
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
  const params = useSearchParams()
  const splitPath = pathname.split("/")[2]
  let tab: string
  if (splitPath === "settings") {
    tab = params.get("tab") || "account"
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
          animationDelay: "0.22s",
        }}
      >
        <BotIcon className="h-5 w-5 flex-shrink-0" />
        Agents
      </Link>
      <Separator />
      <div
        onClick={() => setIsSettingsOpen(!isSettingsOpen)}
        className={`animate-pop-up-in ${isSettingsOpen || splitPath === "settings" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-colors duration-200`}
        style={{
          animationDelay: "0.26s",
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
        className="overflow-y-hidden transition-all duration-300"
        style={{
          height: isSettingsOpen ? settingsRef.current?.scrollHeight : "0px",
        }}
      >
        <Link
          href="/dashboard/settings?tab=account"
          onClick={() => setIsOpen(false)}
          className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-75 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "account" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <UserIcon className="h-5 w-5 flex-shrink-0" />
          Account
        </Link>
        <Link
          href="/dashboard/settings?tab=subscription"
          onClick={() => setIsOpen(false)}
          className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-100 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "subscription" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <CreditCardIcon className="h-5 w-5 flex-shrink-0" />
          Subscription
        </Link>
        <Link
          href="/dashboard/settings?tab=security"
          onClick={() => setIsOpen(false)}
          className={`${isSettingsOpen ? "translate-y-0 opacity-100 delay-125 duration-300" : "translate-y-4 opacity-5 duration-100"} ${tab! === "security" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-all`}
        >
          <LockIcon className="h-5 w-5 flex-shrink-0" />
          Security
        </Link>
        <Separator className="mt-2" />
      </div>
      <Link
        href="/dashboard/docs"
        onClick={() => setIsOpen(false)}
        className={`animate-pop-up-in ${splitPath === "docs" ? "text-foreground bg-accent border-border-hover" : "border-transparent"} flex items-center gap-2 rounded-md border px-3 py-2 transition-colors duration-200`}
        style={{
          animationDelay: "0.3s",
        }}
      >
        <BookOpenIcon className="h-5 w-5 flex-shrink-0" />
        Docs
      </Link>
    </div>
  )
}
