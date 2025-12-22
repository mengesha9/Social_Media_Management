"use client"
import AnimatedHamburger from "@/components/custom/animated-hamburger"
import HoverArrow from "@/components/custom/hover-arrow"
import SquibIcon from "@/components/interface/squib-icon"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import DarkModeToggle from "@/features/navigation/dark-mode-toggle"
import GlobalHeaderUserClient from "@/features/navigation/global-header/global-header-user-client"
import { AgentInfo } from "@/types/agent"
import { UserInfoWithOnboarding } from "@/types/user"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import ResearchContent from "./research-content"
import ResearchFormMenu from "./research-form-menu"
import ResearchFormProgress from "./research-form-progress"
import { ResearchProvider } from "./research-provider"

export default function ResearchClient({
  user,
  agent,
  inviteToken,
}: {
  user: UserInfoWithOnboarding
  agent: AgentInfo
  inviteToken?: string
}) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const pathname = usePathname()

  // Determine back link based on current path
  const backHref = pathname?.startsWith("/build-agent/") ? "/dashboard/agents" : "/"

  const SidebarContent = () => (
    <div className="flex h-full flex-col gap-2 sm:-mt-6 md:-mt-16">
      <div className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        <Link
          href={backHref}
          onClick={() => setIsDrawerOpen(false)}
          className="group/arrow flex w-fit items-center gap-2 py-2"
        >
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="w-25" />
        </Link>

        <ResearchFormMenu setIsDrawerOpen={setIsDrawerOpen} />
      </div>

      <div className="flex flex-shrink-0 flex-col gap-2">
        <ResearchFormProgress />
      </div>
    </div>
  )

  return (
    <ResearchProvider user={user} agent={agent} inviteToken={inviteToken}>
      <div className="bg-accent-background flex min-h-screen flex-col">
        {/* Desktop Global Header - Fixed at top */}
        <div className="hidden lg:flex lg:items-center lg:justify-end lg:px-8 lg:py-4">
          <div className="flex items-center gap-2">
            <DarkModeToggle />
            <GlobalHeaderUserClient user={user} />
          </div>
        </div>

        {/* Mobile Header with Drawer - Outside of flex container */}
        <div className="lg:hidden">
          <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
            <div className="bg-background fixed top-0 left-0 z-10 flex w-full items-center justify-between gap-4 border-b px-4 py-2 shadow-lg">
              <DrawerTrigger asChild>
                <Button variant="outline" size="icon">
                  <AnimatedHamburger
                    isOpen={isDrawerOpen}
                    className="text-foreground-secondary !h-5 !w-5"
                  />
                </Button>
              </DrawerTrigger>
              <div className="flex items-center gap-2">
                <DarkModeToggle />
                <GlobalHeaderUserClient user={user} />
              </div>
            </div>
            <DrawerContent className="h-[90vh] max-h-[90vh] p-5 [&>div:first-child]:hidden">
              <DrawerTitle className="sr-only">Research Form Navigation</DrawerTitle>
              <SidebarContent />
            </DrawerContent>
          </Drawer>
        </div>

        {/* Main content area */}
        <div className="flex flex-grow gap-4 px-4 pb-4 lg:gap-8 lg:px-8">
          {/* Desktop Sidebar */}
          <div className="group sticky top-4 hidden max-h-[calc(100vh-2rem)] w-48 flex-shrink-0 flex-col lg:flex lg:w-72 xl:w-82">
            <SidebarContent />
          </div>

          <div className="bg-background mt-16 w-full flex-grow rounded-lg border px-4 py-3 lg:mt-0 lg:px-6 lg:py-5">
            <ResearchContent />
          </div>
        </div>
      </div>
    </ResearchProvider>
  )
}
