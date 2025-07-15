import { WrenchScrewdriverIcon } from "@heroicons/react/24/outline"
import {
  BookIcon,
  BotIcon,
  CreditCardIcon,
  Layers,
  LayoutGridIcon,
  LockIcon,
  LucideIcon,
  Rocket,
  SettingsIcon,
  UserIcon,
} from "lucide-react"

export type NavLink = {
  label: string
  href?: string
  icon: LucideIcon
  blank?: boolean
  dropdown?: NavLink[]
  authorized?: boolean
}

export const DASHBOARD_NAV_LINKS = [
  {
    label: "Overview",
    href: "/dashboard/overview",
    icon: LayoutGridIcon,
  },
  {
    label: "Agents",
    href: "/dashboard/agents",
    icon: BotIcon,
  },
  {
    label: "Settings",
    href: "/dashboard/settings",
    icon: SettingsIcon,
  },
  {
    label: "Docs",
    href: "/docs",
    icon: BookIcon,
  },
]

export const MAIN_NAV_LINKS: NavLink[] = [
  {
    label: "Overview",
    href: "/dashboard/overview",
    icon: LayoutGridIcon,
    blank: false,
    authorized: false,
  },
  {
    label: "Agents",
    href: "/dashboard/agents",
    icon: BotIcon,
    blank: false,
    authorized: false,
  },
  {
    label: "Admin",
    href: "/dashboard/admin",
    icon: WrenchScrewdriverIcon,
    blank: false,
    authorized: true,
    dropdown: [
      {
        label: "Collections",
        href: "/dashboard/admin/collections",
        icon: Layers,
      },
      {
        label: "Generate",
        href: "/dashboard/admin/generate",
        icon: Rocket,
      },
    ],
  },
]

export const ADDITIONAL_NAV_LINKS: NavLink[] = [
  {
    label: "Settings",
    icon: SettingsIcon,
    blank: false,
    authorized: false,
    dropdown: [
      {
        label: "Account",
        href: "/dashboard/settings/account",
        icon: UserIcon,
      },
      {
        label: "Subscription",
        href: "/dashboard/settings/subscription",
        icon: CreditCardIcon,
      },
      {
        label: "Security",
        href: "/dashboard/settings/security",
        icon: LockIcon,
      },
    ],
  },
  {
    label: "Docs",
    href: "/docs",
    icon: BookIcon,
    blank: false,
    authorized: false,
  },
]
