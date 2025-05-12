import { SidebarLink } from "./ui/sidebar-link"
import { SidebarDropdown } from "./ui/sidebar-dropdown"
import { SidebarIconLink } from "./ui/sidebar-icon-link"
import { getMenuItems } from "@/utils/docs/docs-transforms"
import { cn } from "@/utils/ui/utils"

export function Sidebar({ className }: { className?: string }) {
  const menuItems = getMenuItems()

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {menuItems.map((group, index) => (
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
                      icon={item.icon}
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
