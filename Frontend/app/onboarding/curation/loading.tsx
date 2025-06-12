import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import Logo from "@/components/interface/logo"
import { CalendarIcon, MessageCircleIcon, PencilIcon } from "lucide-react"
import React from "react"

export default function loading() {
  return (
    <div className="bg-accent-background flex h-fit flex-col">
      <div className="flex h-fit min-h-screen px-4 py-6 lg:px-8">
        <div className="w-72 flex-shrink-0 pr-4 lg:w-96 lg:pr-6">
          <div className="sticky top-6 h-fit">
            <div className="flex flex-1 flex-col gap-6">
              <div className="flex flex-col gap-6 lg:gap-12">
                <Logo href="/" />
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-medium">Curation</h2>
                  <p className="text-muted-foreground text-sm">
                    Let&apos;s create your first curation.
                  </p>
                </div>
              </div>
              {/* Menu items */}
              <div className="flex flex-col gap-4">
                <button
                  type="button"
                  disabled
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5`}
                  >
                    <PencilIcon className="h-4 w-4 lg:h-5 lg:w-5" />
                  </div>
                  <div className="flex flex-col text-left">
                    <h3 className="font-medium">Posts</h3>
                    <p className="text-muted-foreground text-sm">
                      Fine tune the way your agent posts.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-5 w-5 flex-shrink-0 opacity-0 lg:h-6 lg:w-6`}
                  />
                </button>
                <button
                  type="button"
                  disabled
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div
                    className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5`}
                  >
                    <MessageCircleIcon className="h-4 w-4 lg:h-5 lg:w-5" />
                  </div>
                  <div className="flex flex-col text-left">
                    <h3 className="font-medium">Replies</h3>
                    <p className="text-muted-foreground text-sm">
                      Fine tune the way your agent replies.
                    </p>
                  </div>
                  <div
                    className={`ml-auto h-5 w-5 flex-shrink-0 opacity-0 lg:h-6 lg:w-6`}
                  />
                </button>
                <button
                  type="button"
                  disabled
                  className={`flex translate-y-3 items-start gap-2 rounded-md border p-2 opacity-10 lg:gap-4 lg:p-3`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`bg-background flex items-center justify-center rounded-md border p-2 lg:p-2.5`}
                    >
                      <CalendarIcon className="h-4 w-4 lg:h-5 lg:w-5" />
                    </div>
                    <div className="flex flex-col text-left">
                      <h3 className="font-medium">Schedule</h3>
                      <p className="text-muted-foreground text-sm">
                        Schedule your second curation.
                      </p>
                    </div>
                  </div>
                  <div
                    className={`ml-auto h-5 w-5 flex-shrink-0 opacity-0 lg:h-6 lg:w-6`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="bg-background flex w-full flex-col rounded-md border p-6">
          <div className="flex h-full w-full flex-col items-center justify-center">
            <AnimatedLogoOutline className="h-20 w-20" />
          </div>
        </div>
      </div>
    </div>
  )
}
