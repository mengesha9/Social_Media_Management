import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BUILD_NEW_AGENT_DROPDOWN_LINKS } from "@/constants/ui/dashboard-ui-constants"
import { ChevronDownIcon } from "@heroicons/react/24/outline"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import CreateButton from "./create-button"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { Suspense } from "react"

export default function MobileAgentDropdown() {
  return (
    <Suspense fallback={<MobileAgentDropdownLoading />}>
      <MobileAgentDropdownInner />
    </Suspense>
  )
}

async function MobileAgentDropdownInner() {
  const { data } = await getUserInfo()
  const userPlan = data?.plan || "free"
  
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
          <div className="grid grid-cols-2 gap-3">
            <CreateButton client="twitter" userPlan={userPlan} />
            <CreateButton client="linkedin" userPlan={userPlan} />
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

function MobileAgentDropdownLoading() {
  return (
    <Button disabled>
      Build new Agent
      <ChevronDownIcon className="h-4 w-4" />
    </Button>
  )
}
