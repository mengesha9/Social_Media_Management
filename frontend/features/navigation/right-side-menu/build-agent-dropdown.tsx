import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { BUILD_NEW_AGENT_DROPDOWN_LINKS } from "@/constants/ui/dashboard-ui-constants"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { canCreateAgent } from "@/fetches/agent/canCreateAgent"
import { ChevronDownIcon, AlertCircle } from "lucide-react"
import { Suspense } from "react"
import CreateButton from "./create-button"

export default function BuildAgentDropdown() {
  return (
    <Suspense fallback={<BuildAgentDropdownLoading />}>
      <BuildAgentDropdownInner />
    </Suspense>
  )
}

async function BuildAgentDropdownInner() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return <EmailNotVerifiedBuild />
  }

  if (!data.emailVerified) {
    return <EmailNotVerifiedBuild />
  }

  // Check if user can create more agents
  const agentCheck = await canCreateAgent()

  // If user has reached their limit, show disabled button with tooltip
  if (!agentCheck.canCreate) {
    return (
      <AgentLimitReached
        message={agentCheck.message}
        currentCount={agentCheck.currentCount}
        limit={agentCheck.limit}
      />
    )
  }

  // Split links into active and coming soon
  const activeLinks = BUILD_NEW_AGENT_DROPDOWN_LINKS.filter((link) => !link.isDisabled)
  const comingSoonLinks = BUILD_NEW_AGENT_DROPDOWN_LINKS.filter((link) => link.isDisabled)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button>
          Build new Agent
          <ChevronDownIcon className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4">
        <div className="space-y-4">
          {/* Active platforms in grid */}
          {/* {activeLinks.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <div className="px-2 py-1.5 text-xs text-muted-foreground">
          Agents: {agentCheck.currentCount}/{agentCheck.limit}
        </div>
        {activeLinks.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="border-border bg-background flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border p-4 text-center transition-shadow hover:shadow-md"
                >
                  <div className="flex items-center justify-center">{link.icon}</div>
                  <span className="text-sm font-medium">{link.label}</span>
                </Link>
              ))}
            </div>
          )} */}
          <div className="grid grid-cols-2 gap-3">
            <CreateButton client="twitter" />
            <CreateButton client="linkedin" />
          </div>

          {/* Coming soon platforms in stacked list */}
          {comingSoonLinks.length > 0 && (
            <div className="space-y-2">
              {activeLinks.length > 0 && (
                <div className="border-t pt-3">
                  <p className="text-muted-foreground mb-2 text-xs">Roadmap:</p>
                </div>
              )}
              {comingSoonLinks.map((link) => (
                <div
                  key={link.label}
                  className="bg-muted/30 flex items-center justify-between rounded-md p-2 opacity-60"
                >
                  <div className="flex items-center gap-2">
                    {link.icon}
                    <span className="text-sm">{link.label}</span>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    Coming Soon
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

const EmailNotVerifiedBuild = () => {
  return (
    <Tooltip>
      <TooltipTrigger>
        <div>
          <Button disabled className="w-full">
            Build new Agent
            <ChevronDownIcon className="h-4 w-4" />
          </Button>
        </div>
      </TooltipTrigger>
      <TooltipContent>
        <p>Please verify your email to build an agent</p>
      </TooltipContent>
    </Tooltip>
  )
}

const BuildAgentDropdownLoading = () => {
  return (
    <Button disabled className="w-full">
      Build new Agent
      <ChevronDownIcon className="h-4 w-4" />
    </Button>
  )
}

const AgentLimitReached = ({
  message,
  currentCount,
  limit,
}: {
  message: string
  currentCount: number
  limit: number
}) => {
  return (
    <Tooltip>
      <TooltipTrigger>
        <div>
          <Button disabled className="w-full" variant="outline">
            <AlertCircle className="mr-1 h-4 w-4 text-orange-500" />
            Agent Limit Reached ({currentCount}/{limit})
          </Button>
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <p>{message}</p>
      </TooltipContent>
    </Tooltip>
  )
}
