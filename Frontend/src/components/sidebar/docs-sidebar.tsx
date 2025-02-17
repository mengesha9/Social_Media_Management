"use client"

import { CheckBadgeIcon, RocketLaunchIcon } from "@heroicons/react/24/outline"
import { SidebarLink } from "./ui/sidebar-link"
import { SidebarDropdown } from "./ui/sidebar-dropdown"
import { SidebarIconLink } from "./ui/sidebar-icon-link"

type NavigationItem = {
  type: "icon-link" | "dropdown-link" | "link"
  title: string
  href: string
  icon?: React.ElementType
  items?: NavigationItem[]
}

type NavigationGroup = {
  header: string
  items: NavigationItem[]
}

const navigationItems: NavigationGroup[] = [
  {
    header: "",
    items: [
      {
        type: "icon-link",
        title: "Overview",
        href: "/docs",
        icon: CheckBadgeIcon,
      },
      {
        type: "icon-link",
        title: "Getting Started",
        href: "/docs/getting-started",
        icon: RocketLaunchIcon,
      },
    ],
  },
  {
    header: "Platform Essentials",
    items: [
      {
        type: "link",
        title: "How It Works",
        href: "/docs/how-it-works",
      },
      {
        type: "link",
        title: "Plans & Pricing",
        href: "/docs/plans-and-pricing",
      },
      {
        type: "link",
        title: "Platform Walkthrough",
        href: "/docs/platform-walkthrough",
      },
      {
        type: "dropdown-link",
        title: "Automation",
        href: "/docs/automation",
        items: [
          {
            type: "link",
            title: "AI Agents",
            href: "/docs/automation/ai-agents",
          },
          {
            type: "link",
            title: "Agent Swarms",
            href: "/docs/automation/agent-swarms",
          },
        ],
      },
      {
        type: "dropdown-link",
        title: "Content",
        href: "/docs/content",
        items: [
          {
            type: "link",
            title: "Templates",
            href: "/docs/content/templates",
          },
          {
            type: "link",
            title: "Post Approval",
            href: "/docs/content/post-approval",
          },
          {
            type: "link",
            title: "Brand Cloning",
            href: "/docs/content/brand-cloning",
          },
        ],
      },
      {
        type: "dropdown-link",
        title: "Outreach",
        href: "/docs/outreach",
        items: [
          {
            type: "link",
            title: "Call Services",
            href: "/docs/outreach/call-services",
          },
          {
            type: "link",
            title: "Mirror Competitors",
            href: "/docs/outreach/mirror-competitors",
          },
        ],
      },
      {
        type: "dropdown-link",
        title: "Insights",
        href: "/docs/insights",
        items: [
          {
            type: "link",
            title: "Research",
            href: "/docs/insights/research",
          },
          {
            type: "link",
            title: "Analytics",
            href: "/docs/insights/analytics",
          },
        ],
      },
    ],
  },
]

export function Sidebar() {
  return (
    <div className="flex flex-col gap-4">
      {navigationItems.map((group, index) => (
        <div key={index} className="flex flex-col gap-3">
          {group.header && (
            <h2 className="ml-3 text-xs font-medium text-gray-500">
              {group.header}
            </h2>
          )}
          <ul className="flex flex-col gap-1">
            {group.items.map((item, index) => {
              if (item.type === "icon-link") {
                return (
                  <li key={index}>
                    <SidebarIconLink
                      href={item.href}
                      title={item.title}
                      icon={item.icon as React.ElementType}
                    />
                  </li>
                )
              } else if (item.type === "dropdown-link") {
                const dropdownItems =
                  item.items?.map((subItem) => ({
                    type: subItem.type,
                    href: subItem.href,
                    title: subItem.title,
                  })) ?? []

                return (
                  <li key={index}>
                    <SidebarDropdown
                      href={item.href}
                      title={item.title}
                      items={dropdownItems}
                    />
                  </li>
                )
              } else if (item.type === "link") {
                return (
                  <li key={index}>
                    <SidebarLink href={item.href} title={item.title} />
                  </li>
                )
              }
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
