import SectionHeader from "@/features/landing/header/landing-header-server"
import { lazy, Suspense } from "react"
import SectionCarousel from "./section-carousel-progressive"
import SectionStats from "./section-stats-optimized"

// Lazy load only below-the-fold sections
const SectionFeatures = lazy(() => import("./section-features-optimized"))
const SectionWorkflow = lazy(() => import("./section-workflow"))
// const SectionAudience = lazy(() => import("./section-audience"))
const SectionCollaboration = lazy(() => import("./section-collaboration"))
const SectionTimeline = lazy(() => import("./section-timeline"))
// const SectionSecurity = lazy(() => import("./section-security"))
const SectionPricing = lazy(() => import("./section-pricing"))
const SectionCTA = lazy(() => import("./section-cta"))

const LandingMain = () => {
  return (
    <main className="bg-background-secondary relative flex h-fit flex-col">
      <div className="relative flex flex-col justify-between gap-0 pt-0 pb-0 sm:gap-0 sm:pt-12 sm:pb-24">
        {/* Critical above-the-fold content - no lazy loading */}
        <SectionHeader />
        <SectionCarousel />
        <SectionStats />

        {/* Below-the-fold content - lazy loaded */}
        <Suspense fallback={<div className="h-96" />}>
          <SectionWorkflow />
        </Suspense>
        <Suspense fallback={<div className="h-96" />}>
          <SectionFeatures />
        </Suspense>
        <Suspense fallback={<div className="h-96" />}>
          <SectionCollaboration />
        </Suspense>
        {/* <Suspense fallback={<div className="h-96" />}>
          <SectionSecurity />
        </Suspense> */}
        {/* <Suspense fallback={<div className="h-96" />}>
          <SectionAudience />
        </Suspense> */}
        <Suspense fallback={<div className="h-96" />}>
          <SectionTimeline />
        </Suspense>
        <Suspense fallback={<div className="h-96" />}>
          <SectionPricing />
        </Suspense>
        <Suspense fallback={<div className="h-64" />}>
          <SectionCTA />
        </Suspense>
      </div>
    </main>
  )
}

export default LandingMain
