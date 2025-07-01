"use client"

import { useState } from "react"
import { UserInfoWithOnboarding } from "@/types/user"
import ConfigContent from "./config-content"
import ConfigProvider from "./config-provider"
import React from "react"
import Link from "next/link"
import HoverArrow from "@/components/custom/hover-arrow"
import SquibIcon from "@/components/interface/squib-icon"
import SignoutButton from "@/components/custom/sign-out-button"
import DarkModeToggle from "@/features/navigation/dark-mode-toggle"
import ConfigMenu from "./config-menu"
import { Drawer, DrawerTitle, DrawerContent, DrawerTrigger } from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import AnimatedHamburger from "@/components/custom/animated-hamburger"

export default function ConfigClient({
  user,
}: {
  user: UserInfoWithOnboarding
}) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between gap-2">
      <div className="flex flex-col gap-2">
        <Link
          href="/"
          className="group/arrow -ml-6.5 flex w-fit items-center gap-2 px-2 py-2"
        >
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="w-26" />
        </Link>

        <ConfigMenu setIsDrawerOpen={setIsDrawerOpen} />
      </div>

      <div className="flex gap-2">
        <SignoutButton className="flex-grow" />
        <DarkModeToggle />
      </div>
    </div>
  );
  return (
    <ConfigProvider user={user}>
      <div className="bg-accent-background flex min-h-screen gap-4 py-6 lg:gap-8 lg:px-8 lg:py-8 md:pt-8 sm:pt-8 pr-4">
        {/* Desktop Sidebar */}
        <div className="group sticky top-6 hidden max-h-[calc(100vh-4rem)] w-48 flex-shrink-0 flex-col lg:flex lg:top-8 lg:w-72 xl:w-82">
          <SidebarContent />
        </div>

        {/* Mobile Header with Drawer */}
        <div className="lg:hidden">
        <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
        <div className="bg-background fixed top-0 left-0 z-10 flex w-full items-center justify-end gap-4 border-b px-4 py-2 shadow-lg">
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
              <DrawerTitle className="sr-only">
                Configuration Form Navigation
              </DrawerTitle>
              <SidebarContent />
          </DrawerContent>
        </Drawer>

        </div>
        <div className="bg-background flex-grow rounded-lg border px-4 py-3 lg:px-6 lg:py-5 mt-12 lg:mt-0">
          <ConfigContent />
        </div>
      </div>
    </ConfigProvider>
  )
}
