"use client"

import SectionHeader from "@/features/landing/header/landing-header"
import SectionImpact from "./section-impact"
import SectionFeatures from "./section-features"
import SectionPricing from "./section-pricing"
import SectionCta from "./ui/section-cta"
import SectionStack from "./section-stack"
import { SectionBento } from "./section-bento"
import SectionCoreFunctions from "./section-core-functions"

const LandingMain = () => {
  return (
    <main className="relative flex h-fit flex-col">
      <div className="relative flex flex-col justify-between gap-12 pt-0 pb-0 sm:gap-12 sm:pt-12 sm:pb-24">
        <SectionHeader />
        <SectionBento />
        <SectionCoreFunctions />
        <SectionStack />
        <SectionImpact /> 
        <SectionFeatures />
      </div>
      
      <SectionPricing />
      <SectionCta />
    </main>
  )
}

export default LandingMain
