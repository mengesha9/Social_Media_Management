import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import Logo from "@/components/interface/logo"
import { BuildingIcon, CalendarIcon, SearchIcon } from "lucide-react"
import React from "react"

export default function loading() {
  return (
    <div className="bg-accent-background flex h-fit flex-col">
      <div className="grid h-fit min-h-screen grid-cols-12 p-8">
        <div className="col-span-3 flex flex-col gap-8 pr-6">
          <div className="sticky top-6 h-fit">
            <div className="flex flex-1 flex-col gap-6">
              <div className="flex flex-col gap-12">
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
                  className={`flex translate-y-3 gap-4 rounded-md border p-3 opacity-10`}
                >
                  <div
                    className={`bg-background flex h-12 w-12 items-center justify-center rounded-md border`}
                  >
                    <TwitterIcon className="h-5 w-5" />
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
                </button>
                <button
                  type="button"
                  className={`flex translate-y-3 gap-4 rounded-md border p-3 opacity-10`}
                >
                  <div
                    className={`bg-background flex h-12 w-12 items-center justify-center rounded-md border`}
                  >
                    <BuildingIcon className="h-5 w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-md font-medium">Business Goals</h3>
                    <p className="text-muted-foreground text-sm">
                      Share your business objectives, target audience, and brand
                      voice to help us tailor your AI agent&apos;s communication
                      style.
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  className={`flex translate-y-3 gap-4 rounded-md border p-3 opacity-10`}
                >
                  <div
                    className={`bg-background flex h-12 w-12 items-center justify-center rounded-md border`}
                  >
                    <SearchIcon className="h-5 w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-md font-medium">Content Research</h3>
                    <p className="text-muted-foreground text-sm">
                      Identify successful content examples and competitors that
                      inspire you to help shape your AI agent&apos;s content
                      strategy.
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  className={`flex translate-y-3 gap-4 rounded-md border p-3 opacity-10`}
                >
                  <div
                    className={`bg-background flex h-12 w-12 items-center justify-center rounded-md border`}
                  >
                    <CalendarIcon className="h-5 w-5" />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 text-left">
                    <h3 className="text-md font-medium">Demo Registration</h3>
                    <p className="text-muted-foreground text-sm">
                      Schedule a demo with our team to explore how our platform
                      can transform your business workflow and boost
                      productivity.
                    </p>
                  </div>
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
