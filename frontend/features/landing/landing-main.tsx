"use client"

import SectionHeader from "@/features/landing/header/landing-header"
import SectionImpact from "./section-impact"
import SectionFeatures from "./section-features"
import SectionCta from "./ui/section-cta"
import { SectionBento } from "./section-bento"
import SectionCoreFunctions from "./section-core-functions"
import SectionOnboarding from "./section-onboarding"

const LandingMain = () => {
  return (
    <main className="bg-background-secondary relative flex h-fit flex-col">
      <div className="relative flex flex-col justify-between gap-12 pt-0 pb-0 sm:gap-12 sm:pt-12 sm:pb-24">
        <SectionHeader />
        <SectionOnboarding />
        <SectionBento />
        <SectionCoreFunctions />
        <SectionImpact />
        <SectionFeatures />
      </div>
      <SectionCta />
    </main>
  )
}

export default LandingMain
