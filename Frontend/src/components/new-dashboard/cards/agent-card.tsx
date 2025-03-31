import { cn } from "@/lib/utils"
import { buildTypes } from "@/new-src/constants/agents/build-types"
import { mediaSlugs } from "@/new-src/constants/agents/types"
import {
  ArrowRightIcon,
  ChevronRightIcon,
  EllipsisVerticalIcon,
  PencilIcon,
  PlayCircleIcon,
  StopCircleIcon,
  Trash2Icon,
} from "lucide-react"
import MediaIcon from "../media/media-icon"
import { Button } from "../ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu"

export default function AgentCard({
  children,
  platform,
}: {
  children: React.ReactNode
  platform: mediaSlugs
}) {
  return (
    <div className="flex flex-col bg-white border border-gray-200 rounded-md overflow-hidden">
      <div className="flex items-center px-4 py-3">
        <span className="text-sm font-medium text-gray-900">
          {platform
            ? platform.charAt(0).toUpperCase() + platform.slice(1)
            : "X"}{" "}
          Agent
        </span>
      </div>
      <div className="-mx-[1px] -mb-[1px] bg-white border border-gray-200 rounded-md p-4 flex flex-col gap-12">
        {children}
      </div>
    </div>
  )
}

export function AgentCardHeader({
  name,
  platform,
  status,
}: {
  name: string
  platform: mediaSlugs
  status: "running" | "stopped"
}) {
  const statusClasses = {
    running: {
      border: "border-green-600/20",
      badgeBg: "bg-green-600/10",
      bg: "bg-green-600",
      text: "text-green-600",
    },
    stopped: {
      border: "border-red-600/20",
      badgeBg: "bg-red-600/10",
      bg: "bg-red-600",
      text: "text-red-600",
    },
  }

  return (
    <div className="flex flex-row items-start justify-between">
      <div className="flex flex-col gap-4">
        <MediaIcon media={platform} color="#000000" width={48} height={48} />
        <div className="flex flex-row gap-4">
          <h3 className="text-2xl font-medium">{name}</h3>
          <div
            className={cn(
              statusClasses[status].badgeBg,
              statusClasses[status].border,
              "flex flex-row items-center gap-2 rounded-md px-[10px] py-[2px] border"
            )}
          >
            <div
              className={cn(
                statusClasses[status].bg,
                "w-[6px] h-[6px] rounded-full"
              )}
            />
            <span
              className={cn(
                statusClasses[status].text,
                "text-xs font-medium"
              )}
            >
              {status === "running" ? "Running" : "Stopped"}
            </span>
          </div>
        </div>
      </div>
      <AgentCardActions status={status} />
    </div>
  )
}

export function AgentCardActions({
  status,
}: {
  status: "running" | "stopped"
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon">
          <EllipsisVerticalIcon className="w-4 h-4 text-gray-500" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="bottom" sideOffset={10}>
        <DropdownMenuItem className="flex items-center gap-2 text-red-500 focus:bg-red-500/5 focus:text-red-600">
          <Trash2Icon className="w-4 h-4" />
          <span>Delete</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <DropdownMenuItem className="flex items-center justify-between">
              <span>Clone</span>
              <ChevronRightIcon className="w-4 h-4" />
            </DropdownMenuItem>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" sideOffset={18} align="start">
            {Object.entries(buildTypes).map(([key, buildType]) => (
              <DropdownMenuItem
                key={key}
                disabled={!buildType.released}
                className={cn(
                  "flex items-center justify-between",
                  buildType.released ? "cursor-pointer" : "cursor-not-allowed"
                )}
              >
                <div className="flex items-center gap-2">
                  <MediaIcon
                    media={buildType.slug}
                    color={buildType.released ? "#111827" : "#6b7280"}
                    width={16}
                    height={16}
                  />
                  <span>{buildType.name}</span>
                </div>
                {!buildType.released && (
                  <div className="border border-gray-200 rounded-md px-1 py-0.5 flex items-center gap-1">
                    <span className="text-xs">Coming Soon</span>
                  </div>
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenuSeparator />
        {status === "running" ? (
          <DropdownMenuItem className="flex items-center gap-2 text-red-500 focus:bg-red-500/5 focus:text-red-600">
            <StopCircleIcon className="w-4 h-4" />
            <span>Stop</span>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem className="flex items-center gap-2 text-green-600 focus:bg-green-600/5 focus:text-green-700">
            <PlayCircleIcon className="w-4 h-4" />
            <span>Start</span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AgentCardFooter() {
  return (
    <div className="flex flex-row items-center gap-3">
      <Button
        variant="outline"
        className="flex-1 flex flex-row items-center gap-2"
      >
        <PencilIcon className="w-4 h-4" />
        <span>Modify</span>
      </Button>
      <Button className="flex-1 flex flex-row items-center gap-2">
        <span>View Analytics</span>
        <ArrowRightIcon className="w-4 h-4" />
      </Button>
    </div>
  )
}
