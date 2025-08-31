"use client"

import { Button } from "@/components/ui/button"
import WordListSwap from "@/features/landing/components/word-list-swap"
import Header from "@/features/landing/header/header"
import "@/styles/rotating-text-box.css"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { LayoutGroup } from "motion/react"
import { useRouter } from "next/navigation"
import React, { memo } from "react"
import { User } from "@supabase/supabase-js"

interface LandingHeaderClientProps {
  initialUser: User | null
}

const LandingHeaderClient: React.FC<LandingHeaderClientProps> = memo(({ initialUser }) => {
  const router = useRouter()

  const textContent = {
    heading2: "Always",
    rotatingTexts: [
      "Scale Client Brands",
      "Manage Multiple Clients",
      "Deliver Real Results",
      "Automate Social Engagement",
      "Automate Client Growth",
      "Drive Client Success",
    ],
    subtitle:
      "Join agencies worldwide using Squib to manage client social accounts, deploy AI personas, automate entire engagement campaigns, and scale without hiring.",
    buttonText: "Start Now",
  }

  return (
    <div className="flex w-full flex-col">
      <div className="mx-auto flex w-full max-w-screen-md flex-col items-start justify-center gap-4 px-4 pt-16 sm:items-center sm:justify-start sm:gap-6 sm:px-6 sm:pt-24 lg:justify-center lg:px-8">
        {/* main title + rotating */}
        <Header
          title={
            <LayoutGroup>
              <div className="flex w-full flex-col">
                <div className="text-foreground mb-2 flex w-full justify-start overflow-hidden text-left text-[clamp(1.5rem,5vw,3rem)] leading-tight font-medium tracking-tight sm:mb-3 sm:justify-center sm:text-center sm:text-[clamp(2rem,6vw,3.5rem)]">
                  The Agency Platform for Client Management
                </div>
                <div className="font-white flex w-full flex-wrap items-center justify-start gap-2 overflow-hidden text-left text-[clamp(1.25rem,5vw,2.5rem)] leading-tight sm:flex-nowrap sm:justify-center sm:gap-3 sm:text-center sm:text-[clamp(1.75rem,6vw,3rem)]">
                  <WordListSwap
                    texts={textContent.rotatingTexts}
                    mainClassName="px-2 sm:px-3 md:px-4 bg-primary text-white overflow-hidden py-1 sm:py-1.5 md:py-2 justify-center rounded-md sm:rounded-lg smooth-width-transition z-10"
                    staggerFrom="last"
                    loop
                    auto
                    splitBy="characters"
                    animatePresenceInitial
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    exit={{ y: "-120%" }}
                    staggerDuration={0.04}
                    splitLevelClassName="overflow-hidden pb-0"
                    elementLevelClassName="overflow-hidden pb-0"
                    transition={{ type: "tween", duration: 0.2 }}
                    rotationInterval={3500}
                  />
                </div>
              </div>
            </LayoutGroup>
          }
          subtitle={textContent.subtitle}
          subtitleClassName="pt-3 sm:pt-8 text-left sm:text-center text-sm sm:text-base md:text-lg"
          defaultView
        />

        {/* CTA button - no animation delays */}
        <div className="flex w-full justify-start sm:justify-center">
          <div className="gpu-layer">
            <div className="mt-4 flex w-full flex-col gap-3 sm:mt-6 sm:w-auto sm:flex-row">
              <Button
                variant="primary-dark"
                size="default"
                className="w-full px-4 text-white sm:w-auto sm:px-6"
                onClick={() => {
                  if (initialUser) {
                    router.push("/dashboard/overview")
                  } else {
                    router.push("/accounts/sign-up")
                  }
                }}
              >
                <span className="sm:text-md text-sm font-normal text-white">
                  {initialUser ? "Go to Dashboard" : textContent.buttonText}
                </span>
                <ArrowRightIcon className="h-4 w-4 stroke-[1.5] text-white sm:h-5 sm:w-5" />
              </Button>
              <Button
                variant="secondary"
                size="default"
                className="bg-accent-background hover:bg-accent w-full border px-4 transition-colors duration-100 sm:w-auto sm:px-6"
                onClick={() => router.push("/contact")}
              >
                <span className="text-sm sm:text-base">Contact Sales</span>
                <ArrowRightIcon className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})

LandingHeaderClient.displayName = "LandingHeaderClient"

export default LandingHeaderClient
