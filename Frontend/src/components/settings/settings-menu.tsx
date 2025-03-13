import React from "react"
import SectionLayout from "../layout/section-layout"
import { cn } from "@/lib/utils"
import { SettingsPages } from "@/features/profile/components/profile-settings"

const menuItems = [
  {
    name: "Account",
    value: "account",
  },
  {
    name: "Subscription",
    value: "subscription",
  },
  {
    name: "Security",
    value: "security",
  },
  // {
  //   name: "Notifications",
  //   value: "notifications",
  // },
]

interface SettingsMenuProps {
  activePage: SettingsPages
  setActivePageContent: (page: SettingsPages) => void
}

const SettingsMenu = ({
  activePage,
  setActivePageContent,
}: SettingsMenuProps) => {
  return (
    <SectionLayout flexDirection="column" gap="md">
      <div className="flex flex-row gap-2 items-center bg-gray-50 rounded-md border border-gray-200">
        {menuItems.map((item, index) => (
          <div
            key={item.value}
            className={cn(
              "px-3 py-1 rounded-md cursor-pointer border border-transparent -my-[1px]",
              activePage === item.value && "bg-white border border-gray-300",
              index === 0 && "-ml-[1px]"
            )}
            onClick={() => setActivePageContent(item.value as SettingsPages)}
          >
            <span className="text-sm font-medium">{item.name}</span>
          </div>
        ))}
      </div>
    </SectionLayout>
  )
}

export default SettingsMenu
