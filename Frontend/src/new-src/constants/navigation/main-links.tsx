import { NavigationLink } from "@/new-src/constants/navigation/types"

export const mainLinks: NavigationLink[] = [
  {
    label: "Overview",
    href: "/dashboard/overview",
    iconName: "layout-grid",
    external: false,
    variant: "default",
  },
  {
    label: "Agents",
    href: "/dashboard/agents",
    iconName: "bot",
    external: false,
    variant: "default",
    separator: true,
  },
  {
    label: "Settings",
    href: "/dashboard/settings",
    iconName: "settings",
    external: false,
    variant: "default",
  },
  {
    label: "Docs",
    href: "/docs",
    iconName: "book",
    external: true,
    variant: "default",
  },
]

export const profileLinks: NavigationLink[] = [
  {
    label: "Sign Out",
    iconName: "log-out",
    external: false,
    variant: "danger",
  },
]
