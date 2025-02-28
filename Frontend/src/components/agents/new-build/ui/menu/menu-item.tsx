"use client"

import { useRouter, usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import MenuIcon from "./menu-icon"

type MenuItemProps = {
  icon: string
  title: string
  description: string
  isActive: boolean
  step: number
  templateId: string
}

export default function MenuItem({
  icon,
  title,
  description,
  isActive,
  step,
  templateId,
}: MenuItemProps) {
  const router = useRouter()
  const pathname = usePathname()

  console.log("Template ID: ", templateId)

  const handleClick = () => {
    router.push(
      `${pathname}?step=${step}${templateId ? `&templateId=${templateId}` : ""}`
    )
  }

  return (
    <div
      className={cn(
        "group flex gap-3 p-2 rounded-md border border-transparent cursor-pointer hover:bg-gray-100 hover:border-gray-200 transition-all duration-300",
        isActive && "bg-gray-100 border-gray-200"
      )}
      onClick={handleClick}
    >
      <MenuIcon icon={icon} isActive={isActive} />
      <div className="flex flex-col gap-0">
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
    </div>
  )
}
