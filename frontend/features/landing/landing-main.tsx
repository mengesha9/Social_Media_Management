"use client"

import dynamic from "next/dynamic"
import React, { Suspense } from "react"
import SectionHeader from "@/features/landing/header/landing-header"
import SectionCarousel from "./section-carousel"
import SectionStats from "./section-stats"

// Invisible placeholder - no visual loading state
const Placeholder = ({ height = "h-96" }: { height?: string }) => (
  <div className={`${height} bg-transparent`} />
)

// Fast lazy loading with prefetch
const SectionFeatures = dynamic(() => import("./section-features"), {
  loading: () => <Placeholder />,
  ssr: true
})

const SectionWorkflow = dynamic(() => import("./section-workflow"), {
  loading: () => <Placeholder />,
  ssr: true
})

const SectionAudience = dynamic(() => import("./section-audience"), {
  loading: () => <Placeholder />,
  ssr: true
})

const SectionCollaboration = dynamic(() => import("./section-collaboration"), {
  loading: () => <Placeholder />,
  ssr: true
})

const SectionTimeline = dynamic(() => import("./section-timeline"), {
  loading: () => <Placeholder />,
  ssr: true
})

const SectionSecurity = dynamic(() => import("./section-security"), {
  loading: () => <Placeholder />,
  ssr: true
})

const SectionCTA = dynamic(() => import("./section-cta"), {
  loading: () => <Placeholder height="h-64" />,
  ssr: true
})

const LandingMain = () => {
  return (
    <main className="bg-background-secondary relative flex h-fit flex-col">
      <div className="relative flex flex-col justify-between gap-0 pt-0 pb-0 sm:gap-0 sm:pt-12 sm:pb-24">
        {/* Load all sections immediately - no lazy loading delays */}
        <SectionHeader />
        <SectionCarousel />
        <SectionStats />
        <Suspense fallback={<Placeholder />}>
          <SectionWorkflow />
        </Suspense>
        <Suspense fallback={<Placeholder />}>
          <SectionFeatures />
        </Suspense>
        <Suspense fallback={<Placeholder />}>
          <SectionCollaboration />
        </Suspense>
        <Suspense fallback={<Placeholder />}>
          <SectionSecurity />
        </Suspense>
        <Suspense fallback={<Placeholder />}>
          <SectionAudience />
        </Suspense>
        <Suspense fallback={<Placeholder />}>
          <SectionTimeline />
        </Suspense>
        <Suspense fallback={<Placeholder height="h-64" />}>
          <SectionCTA />
        </Suspense>
      </div>
    </main>
  )
}

export default LandingMain
