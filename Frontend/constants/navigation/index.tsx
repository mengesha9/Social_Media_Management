import {
    BookIcon,
    BotIcon,
    CreditCardIcon,
    LayoutGridIcon,
    LockIcon,
    LucideIcon,
    SettingsIcon,
    UserIcon,
} from "lucide-react"

export type NavLink = {
  label: string
  href?: string
  icon: LucideIcon
  blank?: boolean
  dropdown?: NavLink[]
}

export const MAIN_NAV_LINKS: NavLink[] = [
  {
    label: "Overview",
    href: "/dashboard/overview",
    icon: LayoutGridIcon,
    blank: false,
  },
  {
    label: "Agents",
    href: "/dashboard/agents",
    icon: BotIcon,
    blank: false,
  },
]

export const ADDITIONAL_NAV_LINKS: NavLink[] = [
  {
    label: "Settings",
    icon: SettingsIcon,
    blank: false,
    dropdown: [
      {
        label: "Account",
        href: "/dashboard/settings?tab=account",
        icon: UserIcon,
      },
      {
        label: "Subscription",
        href: "/dashboard/settings?tab=subscription",
        icon: CreditCardIcon,
      },
      {
        label: "Security",
        href: "/dashboard/settings?tab=security",
        icon: LockIcon,
      },
    ],
  },
  {
    label: "Docs",
    href: "/docs",
    icon: BookIcon,
    blank: true,
  },
]
