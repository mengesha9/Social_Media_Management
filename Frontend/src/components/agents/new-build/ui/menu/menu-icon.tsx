import { cn } from "@/lib/utils"
import {
  Cog8ToothIcon,
  CreditCardIcon,
  CubeTransparentIcon,
  RocketLaunchIcon,
} from "@heroicons/react/24/outline"
import { LinkIcon, UserCircleIcon } from "lucide-react"

type MenuIconProps = {
  icon: string
  isActive: boolean
  showHighlight?: boolean
}

type IconMap = {
  [key: string]: React.ElementType
}

const iconMap: IconMap = {
  link: LinkIcon,
  "user-circle": UserCircleIcon,
  "cog-8-tooth": Cog8ToothIcon,
  "cube-transparent": CubeTransparentIcon,
  "credit-card": CreditCardIcon,
  "rocket-launch": RocketLaunchIcon,
}

export default function MenuIcon({
  icon,
  isActive,
  showHighlight,
}: MenuIconProps) {
  if (!iconMap[icon as keyof typeof iconMap]) {
    return null
  }

  const Icon = iconMap[icon as keyof typeof iconMap]
  return (
    <div
      className={cn(
        "relative bg-white border border-gray-200 h-fit w-fit p-2 rounded-md group-hover:shadow-none transition-all duration-300",
        !isActive && "shadow-sm",
        showHighlight && "border-red-500"
      )}
    >
      <Icon className="w-5 h-5 text-gray-700 stroke-[1.5]" />
      {showHighlight && (
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full" />
      )}
    </div>
  )
}
