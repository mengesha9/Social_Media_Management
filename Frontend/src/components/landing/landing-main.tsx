"use client"

import React from "react"

import SectionHeader from "@/components/landing/sections/section-header"
import SectionExplanation from "@/components/landing/sections/section-explanation"
import SectionFeatures from "@/components/landing/sections/section-features"
import SectionPricing from "@/components/landing/sections/section-pricing"
import SectionCoreFunctions from "@/components/landing/sections/section-corefunctions"
import SectionImpact from "@/components/landing/sections/section-impact"
import SectionPreview from "@/components/landing/sections/section-preview"
import { Particles } from "../ui/particles"
import SectionScroll from "./sections/section-scroll"
import SectionCta from "./sections/section-cta"

const LandingMain = () => {
  return (
    <main className="flex flex-col h-fit relative">
      <div className="flex flex-col justify-between relative gap-12 sm:gap-24 pb-0 sm:pb-24 pt-0 sm:pt-12">
        <SectionHeader />

        {/* Container for Scroll + Preview */}
        <div className="w-full max-w-screen-xl mx-auto relative z-10">
          {/* Side-by-side layout */}
          <div className="flex flex-col lg:flex-row">
            {/* Left side - scroll section */}
            <div className="w-full lg:w-1/2 lg:min-h-[100vh] px-4 flex items-center">
              <SectionScroll />
            </div>

            {/* Right side - Desktop only preview with sticky behavior */}
            <div className="w-full lg:w-1/2 hidden lg:flex lg:min-h-[100vh]">
              <div className="sticky top-0 h-screen w-full flex items-center justify-center px-4">
                <div className="w-full max-w-lg">
                  <SectionPreview className="hidden lg:block" />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="relative">
          <div
            id="about"
            className="absolute -top-[100px] left-0 w-10 h-10 z-50"
          />
          <SectionCoreFunctions />
        </div>

        <SectionImpact />
      </div>
      <div className="relative flex flex-col gap-12 sm:gap-24 sm:py-16">
        <div
          id="features"
          className="absolute -top-[84px] left-0 w-10 h-10 z-50"
        />
        <SectionFeatures />
      </div>
      <SectionPricing />
      <SectionCta />
      <Particles
        className="absolute top-0 left-0 w-full h-full z-0 opacity-20"
        quantity={1200}
        ease={80}
        color={"rgba(109, 27, 176, 0.4)"}
        refresh
      />
    </main>
  )
}

export default LandingMain
