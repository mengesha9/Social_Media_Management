import { NavigationLink } from "@/new-src/constants/navigation/types"

export const mainLinks: NavigationLink[] = [
  {
    label: "Overview",
    href: "/new-dashboard/overview",
    iconName: "layout-grid",
    external: false,
    variant: "default",
  },
  {
    label: "Agents",
    href: "/new-dashboard/agents",
    iconName: "bot",
    external: false,
    variant: "default",
    separator: true,
  },
  {
    label: "Settings",
    href: "/new-dashboard/settings",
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
    href: "/new-dashboard/overview",
    iconName: "log-out",
    external: false,
    variant: "danger",
  },
]
