import { cn } from "@/lib/utils"
import { buildTypes } from "@/new-src/constants/agents/build-types"
import { agentRoutes } from "@/new-src/constants/routes"
import { ChevronDownIcon } from "lucide-react"
import Link from "next/link"
import MediaIcon from "../media/media-icon"
import { Button } from "../ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../ui/dropdown-menu"

export default function BuildButton() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="flex items-center justify-between px-4" size="lg">
          Build New AI Agent
          <ChevronDownIcon className="ml-2 h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <BuildButtonDropdown />
    </DropdownMenu>
  )
}

export function BuildButtonDropdown() {
  return (
    <DropdownMenuContent
      align="end"
      side="bottom"
      sideOffset={10}
      className="w-64"
    >
      {buildTypes.map((buildType) => (
        <DropdownMenuItem key={buildType.slug} disabled={!buildType.released}>
          <Link
            href={agentRoutes().build}
            className={cn(
              buildType.released
                ? "cursor-pointer"
                : "cursor-not-allowed",
              "flex items-center justify-between gap-2 w-full"
            )}
          >
            <div className="flex items-center gap-2 text-gray-500">
              <MediaIcon
                media={buildType.slug}
                color={buildType.released ? "#111827" : "#6b7280"}
              />
              <span
                className={cn(
                  buildType.released ? "text-gray-900" : "text-gray-500",
                  "text-sm"
                )}
              >
                {buildType.name}
              </span>
            </div>
            {!buildType.released && (
              <div className="border border-gray-200 rounded-md px-1 py-0.5 flex items-center gap-1">
                <span className="text-xs">Coming Soon</span>
              </div>
            )}
          </Link>
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  )
}
