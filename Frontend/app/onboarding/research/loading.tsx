import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import Logo from "@/components/interface/logo"
import { BuildingIcon, CalendarIcon, SearchIcon } from "lucide-react"
import React from "react"

export default function loading() {
  return (
    <div className="bg-accent-background flex h-fit flex-col">
      <div className="flex h-fit min-h-screen px-4 py-6 lg:px-8">
        <div className="w-72 flex-shrink-0 pr-4 lg:w-96 lg:pr-6">
          <div className="sticky top-6 h-fit">
            <div className="flex flex-1 flex-col gap-6">
              <div className="flex flex-col gap-6 lg:gap-12">
                <Logo />
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-medium">
                    Research & Integration Setup
                  </h2>
                  <p className="text-muted-foreground text-sm">
                    Let&apos;s understand your business better by connecting
                    your social accounts and gathering key information to create
                    your personalized AI agent.
                  </p>
                </div>
              </div>
              {/* Menu items */}
              <div className="flex flex-col gap-4">
                <button
                  type="button"
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5`}
                  >
                    <TwitterIcon className="h-4 w-4 lg:h-5 lg:w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-md font-medium">
                      Social Media Integration
                    </h3>
                    <p className="text-muted-foreground text-sm">
                      Connect your Twitter account to help us analyze your
                      current social media presence and engagement patterns.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-5 w-5 flex-shrink-0 opacity-0 lg:h-6 lg:w-6`}
                  />
                </button>
                <button
                  type="button"
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5`}
                  >
                    <BuildingIcon className="h-4 w-4 lg:h-5 lg:w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-md font-medium">Business Goals</h3>
                    <p className="text-muted-foreground text-sm">
                      Share your business objectives, target audience, and brand
                      voice to help us tailor your AI agent&apos;s communication
                      style.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-5 w-5 flex-shrink-0 opacity-0 lg:h-6 lg:w-6`}
                  />
                </button>
                <button
                  type="button"
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5`}
                  >
                    <SearchIcon className="h-4 w-4 lg:h-5 lg:w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-md font-medium">Content Research</h3>
                    <p className="text-muted-foreground text-sm">
                      Identify successful content examples and competitors that
                      inspire you to help shape your AI agent&apos;s content
                      strategy.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-5 w-5 flex-shrink-0 opacity-0 lg:h-6 lg:w-6`}
                  />
                </button>
                <button
                  type="button"
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5`}
                  >
                    <CalendarIcon className="h-4 w-4 lg:h-5 lg:w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-md font-medium">Demo Registration</h3>
                    <p className="text-muted-foreground text-sm">
                      Schedule a demo with our team to explore how our platform
                      can transform your business workflow and boost
                      productivity.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-5 w-5 flex-shrink-0 opacity-0 lg:h-6 lg:w-6`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="bg-background col-span-9 flex flex-col rounded-md border p-6">
          <div className="flex h-full w-full flex-col items-center justify-center">
            <AnimatedLogoOutline className="h-20 w-20" />
          </div>
        </div>
      </div>
    </div>
  )
}
