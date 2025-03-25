"use client"

import React, { useEffect, useState } from "react"

import {
  ArrowLeftEndOnRectangleIcon,
  // BellIcon,
  Cog8ToothIcon,
  MagnifyingGlassIcon,
  // RectangleStackIcon,
  // ShoppingCartIcon,
  DocumentTextIcon,
  Squares2X2Icon,
  UserCircleIcon,
  UserIcon,
} from "@heroicons/react/24/outline"

import { BotIcon } from "lucide-react"
import Logo from "@/components/interface/logo/logo"
import ProfileItem from "./profile-item/profile-item"
import NavigationItem from "./navigation-item/navigation-item"
import { NavigationItemType } from "./navigation-item/navigation-item"
import StandardInput from "../interface/input/standard-input"

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command"
import { DialogTitle } from "../ui/dialog"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/utils/supabase/client"

const AgentsNavigation = () => {
  const router = useRouter()
  const supabase = createClient()

  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const agentsItems: NavigationItemType[] = [
    {
      divider: false,
      linkDetails: {
        icon: Squares2X2Icon,
        name: "Overview",
        href: "/dashboard/overview",
      },
    },
    {
      divider: false,
      linkDetails: {
        icon: BotIcon,
        name: "AI Agents",
        href: "/dashboard/ai-agents",
      },
    },
    // {
    //   divider: false,
    //   linkDetails: {
    //     icon: RectangleStackIcon,
    //     name: "Templates",
    //     href: "/dashboard/templates",
    //   },
    // },
    {
      divider: true,
    },
    // {
    //   divider: false,
    //   linkDetails: {
    //     icon: BellIcon,
    //     name: "Notifications",
    //     href: "/dashboard/notifications",
    //     disabled: true,
    //   },
    // },
    {
      divider: false,
      linkDetails: {
        icon: Cog8ToothIcon,
        name: "Settings",
        href: "/dashboard/settings?activePage=account",
      },
    },
    {
      divider: false,
      linkDetails: {
        icon: DocumentTextIcon,
        name: "Docs",
        href: "/docs/what-is-squib",
        disabled: false,
        target: "_blank",
      },
    },
  ]

  const profileItems: NavigationItemType[] = [
    {
      divider: false,
      linkDetails: {
        icon: UserIcon,
        name: "View Profile",
        href: "/dashboard/profile",
        size: "sm",
        disabled: true,
      },
    },
    {
      divider: true,
    },
    {
      divider: false,
      linkDetails: {
        icon: ArrowLeftEndOnRectangleIcon,
        name: "Logout",
        onClick: async () => {
          await supabase.auth.signOut()
          router.push("/login")
        },
        isLogout: true,
        type: "button",
        variant: "danger",
        size: "sm",
      },
    },
  ]

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setIsSearchOpen((open) => !open)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  return (
    <>
      <div className="hidden lg:block bg-white fixed top-0 left-0 h-screen w-[300px] p-2 pr-0">
        <div className="border border-gray-200 rounded-md flex flex-col justify-between h-full">
          <div className="flex flex-col gap-4 pt-6">
            <div className="px-4">
              <Logo />
            </div>
            <div className="px-4">
              <StandardInput
                placeholder="Search"
                leftIconElement={MagnifyingGlassIcon}
                rightIconElement={<CommandShortcut>⌘K</CommandShortcut>}
                onFocus={() => setIsSearchOpen(true)}
              />
            </div>
            <div className="flex flex-col gap-3 px-4">
              {agentsItems.map((item, index) => (
                <NavigationItem
                  key={index}
                  divider={item.divider}
                  linkDetails={item.linkDetails}
                />
              ))}
            </div>
          </div>
          <div className="px-6 pb-4">
            <ProfileItem profileItems={profileItems} />
          </div>
        </div>
      </div>
      <CommandDialog open={isSearchOpen} onOpenChange={setIsSearchOpen}>
        <CommandInput placeholder="Type a command or search..." />
        <DialogTitle className="hidden">Search Menu</DialogTitle>
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Navigation">
            {agentsItems.map((item, index) => {
              if (
                item.linkDetails?.disabled ||
                item.divider ||
                item.linkDetails?.type === "button"
              ) {
                return null
              }

              const onSelect = () => {
                router.push(item.linkDetails?.href ?? "/dashboard/ai-agents")
                setIsSearchOpen(false)
              }

              return (
                <CommandItem key={index} onSelect={onSelect}>
                  {item.linkDetails?.icon &&
                    React.createElement(item.linkDetails.icon, {
                      className: "w-4 h-4",
                    })}
                  {item.linkDetails?.name}
                </CommandItem>
              )
            })}
          </CommandGroup>
          <CommandGroup heading="Profile">
            {profileItems.map((item, index) => {
              if (
                item.linkDetails?.disabled ||
                item.divider ||
                item.linkDetails?.type === "button"
              ) {
                return null
              }

              const onSelect = () => {
                router.push(item.linkDetails?.href ?? "/dashboard/ai-agents")
                setIsSearchOpen(false)
              }

              return (
                <CommandItem key={index} onSelect={onSelect}>
                  {item.linkDetails?.icon &&
                    React.createElement(item.linkDetails.icon, {
                      className: "w-4 h-4",
                    })}
                  {item.linkDetails?.name}
                </CommandItem>
              )
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}

export default AgentsNavigation
