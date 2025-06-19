import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { BUILD_NEW_AGENT_DROPDOWN_LINKS } from "@/constants/ui/dashboard-ui-constants"
import { ChevronDownIcon } from "@heroicons/react/24/outline"
import Link from "next/link"

export default function MobileAgentDropdown() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>
          Build new Agent
          <ChevronDownIcon className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60" collisionPadding={16}>
        {BUILD_NEW_AGENT_DROPDOWN_LINKS.map((link) => (
          <DropdownMenuItem key={link.label} asChild>
            <Link
              href={link.isDisabled ? "" : link.href}
              className={`${link.isDisabled ? "pointer-events-none cursor-default opacity-50 select-none" : "cursor-pointer"} flex items-center justify-between !gap-0.25 lg:flex-row lg:items-center lg:justify-between`}
            >
              <div className="flex items-center gap-1">
                {link.icon}
                {link.label}
              </div>
              {link.isDisabled && (
                <Badge variant="outline" className="text-xs">
                  Coming Soon
                </Badge>
              )}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
