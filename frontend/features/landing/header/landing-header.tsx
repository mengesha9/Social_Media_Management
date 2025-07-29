"use client"

import { Button } from "@/components/ui/button"
import WordListSwap from "@/features/landing/components/word-list-swap"
import Header from "@/features/landing/header/header"
import { TypingAnimation } from "@/features/landing/header/typing-animation"
import "@/styles/rotating-text-box.css"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { LayoutGroup } from "motion/react"
import { useRouter } from "next/navigation"
import React, { memo, useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { User } from "@supabase/supabase-js"

const SectionHeader: React.FC = memo(() => {
  const router = useRouter()
  const [showButtons, setShowButtons] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Delay button appearance to match text animation completion
    const timer = setTimeout(() => {
      setShowButtons(true)
    }, 600) // Quick delay for faster appearance

    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    const supabase = createClient()
    
    // Get initial user
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
      setLoading(false)
    })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const textContent = {
    heading1: "Own Your Voice at Scale with",
    heading2: "Always",
    rotatingTexts: [
      "LinkedIn",
      "Twitter/X",
      "Multiple Accounts",
      "24/7 Automation",
      "Your Digital Twin",
      "Brand Growth",
      "Smart Engagement",
    ],
    subtitle:
      "Deploy AI twins that sound exactly like you. Grow your brand 24/7 on LinkedIn and X while saving $80k/year. One platform, unlimited potential.",
    buttonText: "Create Your Free Twin",
  }

  return (
    <div className="flex w-full flex-col">
      <div className="mx-auto flex w-full max-w-screen-md flex-col items-start justify-center gap-4 px-4 pt-16 sm:gap-6 sm:items-center sm:justify-start sm:px-6 sm:pt-24 lg:justify-center lg:px-8">

        {/* main title + rotating */}
        <Header
          title={
            <LayoutGroup>
              <div className="flex w-full flex-col">
                <div className="font-regular text-foreground mb-1 sm:mb-2 flex w-full justify-start overflow-hidden text-left text-[clamp(1.125rem,5vw,2.5rem)] leading-tight tracking-tight whitespace-normal sm:whitespace-nowrap sm:justify-center sm:text-center sm:text-[clamp(1.5rem,8vw,4rem)]">
                  {textContent.heading1}
                </div>
                <div className="font-white flex w-full flex-wrap justify-start gap-2 sm:gap-4 overflow-hidden text-left text-[clamp(1.25rem,6vw,3.5rem)] leading-tight sm:flex-nowrap sm:justify-center sm:text-center sm:text-[clamp(1.5rem,8vw,4rem)]">
                  <WordListSwap
                    texts={textContent.rotatingTexts}
                    mainClassName="px-1.5 sm:px-2 md:px-3 bg-primary text-white overflow-hidden py-0.5 sm:py-1 md:py-2 justify-center rounded-md sm:rounded-lg smooth-width-transition z-10"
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
                    rotationInterval={4000}
                  />
                </div>
              </div>
            </LayoutGroup>
          }
          subtitle={textContent.subtitle}
          subtitleClassName="pt-3 sm:pt-8 text-left sm:text-center text-sm sm:text-base md:text-lg"
          defaultView
        />

        {/* CTA button */}
        <div className={`flex w-full justify-start sm:justify-center transition-all duration-500 ${showButtons ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
          <div className="gpu-layer">
            <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Button
                variant="primary-dark"
                size="default"
                className="text-white w-full sm:w-auto px-4 sm:px-6"
                onClick={() => {
                  if (user) {
                    router.push("/dashboard/overview")
                  } else {
                    router.push("/accounts/sign-up")
                  }
                }}
              >
                <TypingAnimation makeTypos={false} className="text-sm sm:text-md font-normal text-white">
                  {user ? "Go to Dashboard" : textContent.buttonText}
                </TypingAnimation>
                <ArrowRightIcon className="h-4 w-4 sm:h-5 sm:w-5 stroke-[1.5] text-white" />
              </Button>
              <Button
                variant="secondary"
                size="default"
                className="bg-accent-background hover:bg-accent border transition-colors duration-100 w-full sm:w-auto px-4 sm:px-6"
                onClick={() => router.push("/contact")}
              >
                <span className="text-sm sm:text-base">Get in Touch</span> <ArrowRightIcon className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})

SectionHeader.displayName = 'SectionHeader'

export default SectionHeader
