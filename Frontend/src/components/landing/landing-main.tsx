"use client"

import React from "react"

import SectionHeader from "@/components/landing/sections/section-header"
import SectionExplanation from "@/components/landing/sections/section-explanation"
import SectionFeatures from "@/components/landing/sections/section-features"
import SectionPricing from "@/components/landing/sections/section-pricing"
import SectionTeam from "./sections/section-corefunctions"
import SectionImpact from "./sections/section-impact"
import SectionPreview from "./sections/section-preview"
import { Particles } from "../ui/particles"

const LandingMain = () => {
  return (
    <main className="flex flex-col h-fit relative">
      <div className="flex flex-col justify-between relative gap-12 sm:gap-24 pb-0 sm:pb-24 pt-0 sm:pt-12">
        <SectionHeader />
        <SectionPreview />
        <SectionTeam />
      </div>
      <SectionImpact />
      <div className="relative flex flex-col py-12 gap-16 sm:gap-32 sm:py-24">
        <div
          id="about"
          className="absolute -top-[84px] left-0 w-10 h-10 z-50"
        />
        <SectionExplanation />
        <SectionFeatures />
      </div>
      <SectionPricing />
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
