"use client"

import SectionHeader from "@/features/landing/header/landing-header"
import SectionImpact from "./section-impact"
import SectionFeatures from "./section-features"
import SectionCta from "./ui/section-cta"
import { SectionBento } from "./section-bento"
import SectionOnboarding from "./section-onboarding"
import SectionPricing from "./section-pricing"

const LandingMain = () => {
  return (
    <main className="bg-background-secondary relative flex h-fit flex-col">
      <div className="relative flex flex-col justify-between gap-12 pt-0 pb-0 sm:gap-12 sm:pt-12 sm:pb-24">
        <SectionHeader />
        <SectionOnboarding />
        <SectionBento />
        <SectionImpact />
        <SectionFeatures />
        <SectionPricing />
      </div>
      <SectionCta />
    </main>
  )
}

export default LandingMain
