import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { BUILD_NEW_AGENT_DROPDOWN_LINKS } from "@/constants/ui/dashboard-ui-constants"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { ChevronDownIcon } from "lucide-react"
import Link from "next/link"
import { Suspense } from "react"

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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>
          Build new Agent
          <ChevronDownIcon className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="dropdown-content-width-full">
        {BUILD_NEW_AGENT_DROPDOWN_LINKS.map((link) => (
          <DropdownMenuItem key={link.label} asChild>
            <Link
              href={link.isDisabled ? "" : link.href}
              className={`${link.isDisabled ? "pointer-events-none cursor-default opacity-50 select-none" : "cursor-pointer"} flex flex-col items-start gap-2 md:max-lg:!gap-0.25 lg:flex-row lg:items-center lg:justify-between`}
            >
              <div className="flex items-center gap-2">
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

const EmailNotVerifiedBuild = () => {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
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
