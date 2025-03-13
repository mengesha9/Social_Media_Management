import React from "react"
import SectionLayout from "../layout/section-layout"
import { cn } from "@/lib/utils"
import Link from "next/link"

const menuItems = [
  {
    name: "Account",
    value: "account",
    href: "/dashboard/settings?activePage=account",
  },
  {
    name: "Subscription",
    value: "subscription",
    href: "/dashboard/settings?activePage=subscription",
  },
  {
    name: "Security",
    value: "security",
    href: "/dashboard/settings?activePage=security",
  },
  // {
  //   name: "Notifications",
  //   value: "notifications",
  // },
]

interface SettingsMenuProps {
  activePage: string
}

const SettingsMenu = ({ activePage }: SettingsMenuProps) => {
  return (
    <SectionLayout flexDirection="column" gap="md">
      <div className="flex flex-row gap-2 items-center bg-gray-50 rounded-md border border-gray-200">
        {menuItems.map((item, index) => (
          <Link
            key={item.name}
            href={item.href}
            className={cn(
              "px-3 py-1 rounded-md cursor-pointer border border-transparent -my-[1px]",
              activePage === item.value && "bg-white border border-gray-300",
              index === 0 && "-ml-[1px]"
            )}
          >
            <span className="text-sm font-medium">{item.name}</span>
          </Link>
        ))}
      </div>
    </SectionLayout>
  )
}

export default SettingsMenu
