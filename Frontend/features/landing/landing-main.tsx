import SectionHeader from "@/features/landing/header/landing-header"
import SectionImpact from "./section-impact"
import SectionFeatures from "./section-features"
import SectionPricing from "./section-pricing"
import SectionCta from "./ui/section-cta"
import SectionStack from "./section-stack"
import { SectionBento } from "./section-bento"

const LandingMain = () => {
  return (
    <main className="relative flex h-fit flex-col">
      <div className="relative flex flex-col justify-between gap-12 pt-0 pb-0 sm:gap-24 sm:pt-12 sm:pb-24">
        <SectionHeader />
        <SectionStack />
        <SectionBento />
        {/* Container for Scroll + Preview */}
        {/* <div className="relative">
          <div id="about" className="absolute -top-25 left-0 z-50 h-10 w-10" />
          <SectionCoreFunctions />
        </div> */}
        <SectionImpact />
      </div>
      <div className="relative flex flex-col gap-12 sm:gap-24 sm:py-16">
        <div id="features" className="absolute -top-21 left-0 z-50 h-10 w-10" />
        <SectionFeatures />
      </div>
      <SectionPricing />
      <SectionCta />
    </main>
  )
}

export default LandingMain
