import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import Logo from "@/components/interface/logo"
import { BuildingIcon, CalendarIcon, SearchIcon } from "lucide-react"
import React from "react"

export default function loading() {
  return (
    <div className="bg-accent-background flex h-fit flex-col">
      <div className="flex h-fit min-h-screen flex-col px-4 py-6 lg:flex-row lg:px-8">
        {/* Sidebar - stacks on top on mobile */}
        <div className="w-full flex-shrink-0 pr-0 lg:w-72 lg:pr-4 xl:w-96 xl:pr-6">
          <div className="sticky top-6 h-fit">
            <div className="flex flex-1 flex-col gap-4 lg:gap-6">
              <div className="flex flex-col gap-4 lg:gap-6 xl:gap-12">
                <Logo />
                <div className="flex flex-col gap-2">
                  <h2 className="text-base font-medium lg:text-lg">
                    Research & Integration Setup
                  </h2>
                  <p className="text-muted-foreground text-xs lg:text-sm">
                    Let&apos;s understand your business better by connecting
                    your social accounts and gathering key information to create
                    your personalized AI agent.
                  </p>
                </div>
              </div>
              {/* Menu items */}
              <div className="flex flex-col gap-2 lg:gap-4">
                <button
                  type="button"
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-1.5 lg:p-2 xl:p-2.5`}
                  >
                    <TwitterIcon className="h-3 w-3 lg:h-4 lg:w-4 xl:h-5 xl:w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-sm font-medium lg:text-base">
                      Social Media Integration
                    </h3>
                    <p className="text-muted-foreground text-xs lg:text-sm">
                      Connect your Twitter account to help us analyze your
                      current social media presence and engagement patterns.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-4 w-4 flex-shrink-0 opacity-0 lg:h-5 lg:w-5 xl:h-6 xl:w-6`}
                  />
                </button>
                <button
                  type="button"
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-1.5 lg:p-2 xl:p-2.5`}
                  >
                    <BuildingIcon className="h-3 w-3 lg:h-4 lg:w-4 xl:h-5 xl:w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-sm font-medium lg:text-base">
                      Business Goals
                    </h3>
                    <p className="text-muted-foreground text-xs lg:text-sm">
                      Share your business objectives, target audience, and brand
                      voice to help us tailor your AI agent&apos;s communication
                      style.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-4 w-4 flex-shrink-0 opacity-0 lg:h-5 lg:w-5 xl:h-6 xl:w-6`}
                  />
                </button>
                <button
                  type="button"
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-1.5 lg:p-2 xl:p-2.5`}
                  >
                    <SearchIcon className="h-3 w-3 lg:h-4 lg:w-4 xl:h-5 xl:w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-sm font-medium lg:text-base">
                      Content Research
                    </h3>
                    <p className="text-muted-foreground text-xs lg:text-sm">
                      Identify successful content examples and competitors that
                      inspire you to help shape your AI agent&apos;s content
                      strategy.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-4 w-4 flex-shrink-0 opacity-0 lg:h-5 lg:w-5 xl:h-6 xl:w-6`}
                  />
                </button>
                <button
                  type="button"
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-1.5 lg:p-2 xl:p-2.5`}
                  >
                    <CalendarIcon className="h-3 w-3 lg:h-4 lg:w-4 xl:h-5 xl:w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-sm font-medium lg:text-base">
                      Demo Registration
                    </h3>
                    <p className="text-muted-foreground text-xs lg:text-sm">
                      Schedule a demo with our team to explore how our platform
                      can transform your business workflow and boost
                      productivity.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-4 w-4 flex-shrink-0 opacity-0 lg:h-5 lg:w-5 xl:h-6 xl:w-6`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
        {/* Main content area - responsive sizing */}
        <div className="bg-background mt-6 flex flex-col rounded-md border p-4 lg:col-span-9 lg:mt-0 lg:p-6">
          <div className="flex h-full w-full flex-col items-center justify-center">
            {/* Responsive AnimatedLogoOutline */}
            <AnimatedLogoOutline className="h-12 w-36 sm:h-16 sm:w-48 md:h-20 md:w-60 lg:h-24 lg:w-72" />
          </div>
        </div>
      </div>
    </div>
  )
}
