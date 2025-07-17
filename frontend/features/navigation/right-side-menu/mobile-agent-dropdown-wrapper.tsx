import { getUserInfo } from "@/fetches/user/getUserInfo"
import { canCreateAgent } from "@/fetches/agent/canCreateAgent"
import { Suspense } from "react"
import MobileAgentDropdown from "./mobile-agent-dropdown"
import MobileAgentDropdownWithLimit from "./mobile-agent-dropdown-with-limit"
import { Button } from "@/components/ui/button"
import { ChevronDownIcon } from "@heroicons/react/24/outline"

export default function MobileAgentDropdownWrapper() {
  return (
    <Suspense fallback={<MobileAgentDropdownLoading />}>
      <MobileAgentDropdownInner />
    </Suspense>
  )
}

async function MobileAgentDropdownInner() {
  const { data, error } = await getUserInfo()

  if (error || !data || !data.emailVerified) {
    return <MobileAgentDropdownDisabled />
  }

  // Check if user can create more agents
  const agentCheck = await canCreateAgent()

  return (
    <MobileAgentDropdownWithLimit 
      canCreate={agentCheck.canCreate}
      message={agentCheck.message}
      currentCount={agentCheck.currentCount}
      limit={agentCheck.limit}
    />
  )
}

const MobileAgentDropdownLoading = () => {
  return (
    <Button disabled className="w-full">
      Build new Agent
      <ChevronDownIcon className="h-4 w-4" />
    </Button>
  )
}

const MobileAgentDropdownDisabled = () => {
  return (
    <Button disabled className="w-full">
      Build new Agent
      <ChevronDownIcon className="h-4 w-4" />
    </Button>
  )
}