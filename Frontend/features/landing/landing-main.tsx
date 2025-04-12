import SectionHeader from "@/features/landing/header/landing-header"
import SectionScroll from "./section-scroll"
import SectionPreview from "./section-preview"
import SectionCoreFunctions from "./section-core-functions"
import SectionImpact from "./section-impact"
import SectionFeatures from "./section-features"
import SectionPricing from "./section-pricing"
import SectionCta from "./ui/section-cta"
import SectionStack from "./section-stack"
import { Particles } from "./ui/particles"
import { SectionBento } from "./section-bento"

const LandingMain = () => {
  return (
    <main className="relative flex h-fit flex-col">
      <div className="relative flex flex-col justify-between gap-12 pt-0 pb-0 sm:gap-24 sm:pt-12 sm:pb-24">
        <SectionHeader />
        <SectionStack />
        <SectionBento />
        {/* Container for Scroll + Preview */}
        <div className="relative z-10 mx-auto w-full max-w-screen-xl">
          {/* Side-by-side layout */}
          <div className="flex flex-col lg:flex-row">
            {/* Left side - scroll section */}
            <div className="flex w-full items-center px-4 lg:min-h-screen lg:w-1/2">
              <SectionScroll />
            </div>

            {/* Right side - Desktop only preview with sticky behavior */}
            <div className="hidden w-full lg:flex lg:min-h-screen lg:w-1/2">
              <div className="sticky top-0 flex h-screen w-full items-center justify-center px-4">
                <div className="w-full max-w-lg">
                  <SectionPreview className="hidden lg:block" />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="relative">
          <div id="about" className="absolute -top-25 left-0 z-50 h-10 w-10" />
          <SectionCoreFunctions />
        </div>
        <SectionImpact />
      </div>
      <div className="relative flex flex-col gap-12 sm:gap-24 sm:py-16">
        <div id="features" className="absolute -top-21 left-0 z-50 h-10 w-10" />
        <SectionFeatures />
      </div>
      <SectionPricing />
      <SectionCta />
      <Particles
        className="absolute top-0 left-0 z-0 h-full w-full opacity-20"
        quantity={1200}
        ease={80}
        color={"rgba(109, 27, 176, 0.4)"}
        refresh
      />
    </main>
  )
}

export default LandingMain
