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
import { UserInfo } from "@/types/user"
import { ChevronDownIcon } from "lucide-react"
import Link from "next/link"

export default async function BuildAgentDropdown() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return <BuildAgentDropdownInner isEmailVerified={false} />
  }

  return <BuildAgentDropdownInner isEmailVerified={data.emailVerified} />
}

function BuildAgentDropdownInner({
  isEmailVerified,
}: {
  isEmailVerified: boolean
}) {
  if (!isEmailVerified) {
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
      <DropdownMenuContent className="w-75">
        {BUILD_NEW_AGENT_DROPDOWN_LINKS.map((link) => (
          <DropdownMenuItem key={link.label} asChild>
            <Link
              href={link.isDisabled ? "" : link.href}
              className={`${link.isDisabled ? "pointer-events-none cursor-default opacity-50 select-none" : "cursor-pointer"} flex items-center justify-between gap-2`}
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
