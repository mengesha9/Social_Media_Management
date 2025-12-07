import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { BUILD_NEW_AGENT_DROPDOWN_LINKS } from "@/constants/ui/dashboard-ui-constants"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { ChevronRightIcon } from "lucide-react"
import { Suspense } from "react"
import CreateAgentButton from "./create-agent-button"

export default function BuildAgentDropdown() {
  return (
    <Suspense fallback={<BuildAgentDropdownLoading />}>
      <BuildAgentDropdownInner />
    </Suspense>
  )
}

async function BuildAgentDropdownInner() {
  const { data, error } = await getUserInfo({ withAgents: true })

  if (error || !data) {
    return <EmailNotVerifiedBuild />
  }

  if (!data.emailVerified) {
    return <EmailNotVerifiedBuild />
  }

  // TODO: update logic here
  // Check if user can create more agents
  // const agentCheck = await canCreateAgent()

  // // If user has reached their limit, show disabled button with tooltip
  // if (!agentCheck.canCreate) {
  //   return (
  //     <AgentLimitReached
  //       message={agentCheck.message}
  //       currentCount={agentCheck.currentCount}
  //       limit={agentCheck.limit}
  //       userPlan={data.plan}
  //     />
  //   )
  // }

  // Split links into active and coming soon
  const activeLinks = BUILD_NEW_AGENT_DROPDOWN_LINKS.filter((link) => !link.isDisabled)
  const comingSoonLinks = BUILD_NEW_AGENT_DROPDOWN_LINKS.filter((link) => link.isDisabled)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button className="group/popover">
          Build New Agent
          <ChevronRightIcon className="h-4 w-4 transition-transform duration-150 group-data-[state=open]/popover:rotate-90" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <CreateAgentButton client="twitter" user={data} />
            <CreateAgentButton client="linkedin" user={data} />
            <CreateAgentButton client="reddit" user={data} />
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
      <TooltipTrigger asChild>
        <Button disabled>
          Build New Agent
          <ChevronRightIcon className="h-4 w-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>Please verify your email to build an agent</p>
      </TooltipContent>
    </Tooltip>
  )
}

const BuildAgentDropdownLoading = () => {
  return (
    <Button disabled>
      Build New Agent
      <ChevronRightIcon className="h-4 w-4" />
    </Button>
  )
}
