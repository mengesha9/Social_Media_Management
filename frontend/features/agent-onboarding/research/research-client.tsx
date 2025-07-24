"use client"
import Link from "next/link"
import { useState } from "react"
import { ResearchProvider } from "./research-provider"
import SquibIcon from "@/components/interface/squib-icon"
import { UserInfoWithOnboarding } from "@/types/user"
import HoverArrow from "@/components/custom/hover-arrow"
import ResearchFormMenu from "./research-form-menu"
import ResearchContent from "./research-content"
import ResearchFormProgress from "./research-form-progress"
import AnimatedHamburger from "@/components/custom/animated-hamburger"
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { usePathname } from "next/navigation"
import { AgentInfo } from "@/types/agent"
import GlobalHeaderUserClient from "@/features/navigation/global-header/global-header-user-client"
import DarkModeToggle from "@/features/navigation/dark-mode-toggle"

export default function ResearchClient({
  user,
  agent,
}: {
  user: UserInfoWithOnboarding
  agent: AgentInfo
}) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const pathname = usePathname()

  // Determine back link based on current path
  const backHref = pathname?.startsWith("/build-agent/") ? "/dashboard/agents" : "/"

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between gap-2">
      <div className="flex flex-col gap-2">
        <Link
          href={backHref}
          onClick={() => setIsDrawerOpen(false)}
          className="group/arrow -ml-6.5 flex w-fit items-center gap-2 px-2 py-2"
        >
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="w-26" />
        </Link>

        <ResearchFormMenu setIsDrawerOpen={setIsDrawerOpen} />
      </div>

      <div className="flex flex-col gap-2">
        <ResearchFormProgress />
      </div>
    </div>
  )

  return (
    <ResearchProvider user={user} agent={agent}>
      <div className="bg-accent-background flex min-h-screen gap-4 py-6 pr-4 sm:pt-8 md:pt-8 lg:gap-8 lg:px-8 lg:py-8">
        {/* Desktop Sidebar */}
        <div className="group sticky top-6 hidden max-h-[calc(100vh-4rem)] w-48 flex-shrink-0 flex-col lg:top-8 lg:flex lg:w-72 xl:w-82">
          <SidebarContent />
        </div>

        {/* Mobile Header with Drawer */}
        <div className="lg:hidden">
          <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
            <div className="bg-background fixed top-0 left-0 z-10 flex w-full items-center justify-end gap-4 border-b px-4 py-2 shadow-lg">
            <DarkModeToggle />
            <GlobalHeaderUserClient user={user} />
              <DrawerTrigger asChild>
                <Button variant="outline" size="icon">
                  <AnimatedHamburger
                    isOpen={isDrawerOpen}
                    className="text-foreground-secondary !h-5 !w-5"
                  />
                </Button>
              </DrawerTrigger>
            </div>
            <DrawerContent className="h-full max-h-[75vh] p-5">
              <DrawerTitle className="sr-only">Research Form Navigation</DrawerTitle>
              <SidebarContent />
            </DrawerContent>
          </Drawer>
        </div>

        <div className="bg-background mt-14 flex-grow rounded-lg border px-4 py-3 lg:mt-12 lg:px-6 lg:py-5">
          <ResearchContent />
        </div>
      </div>
    </ResearchProvider>
  )
}
