"use client"

import { LazySection } from "./components/lazy-section"
import dynamic from "next/dynamic"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"

// Dynamically import the heavy components
const SectionPreview = dynamic(() => import("./section-preview"), {
  loading: () => <Skeleton className="h-1/2 w-full" />,
  ssr: false,
})

const SectionContent = dynamic(
  () => import("./components/enriched-lead").then((mod) => mod.SectionContent),
  {
    loading: () => <Skeleton className="h-full w-full" />,
    ssr: false,
  }
)

const SectionChat = dynamic(() => import("./components/chat"), {
  loading: () => <Skeleton className="h-full w-full" />,
  ssr: false,
})

const ClientSectionContent = () => {
  return (
    <div className="grid w-full grid-cols-1 gap-8 lg:grid-cols-2">
      <div className="flex flex-col items-center justify-center">
        <div className="text-center">
          <p className="text-[#9153C5] font-medium">Unstoppable insight. Unfair advantage.</p>
          <h3 className="text-3xl sm:text-4xl font-bold tracking-tight text-neutral-900 sm:text-4xl dark:text-neutral-100 mt-2">Know Your Leads Like Never Before</h3>
          <p className="text-muted-foreground mt-2 max-w-lg">
            Unlock deep, human-level lead profiles - demographics, intent, style, and signals your competitors can't even touch.
          </p>
        </div>
        <Suspense fallback={<Skeleton className="h-full w-full" />}>
          <SectionContent />
        </Suspense>
      </div>
      <div className="flex flex-col items-center justify-center">
        <div className="text-center">
          <p className="text-[#9153C5] font-medium">Talk Before You Pitch</p>
          <h3 className="text-2xl font-bold mt-2">Practice the Close, Perfect the Pitch</h3>
          <p className="text-muted-foreground mt-2 max-w-lg">
            Rehearse your pitch against enriched lead profiles to convert faster and sell smarter.
          </p>
        </div>
        <Suspense fallback={<Skeleton className="h-full w-full" />}>
          <SectionChat />
        </Suspense>
      </div>
    </div>
  )
}

const SectionStack = () => {
  return (
    <LazySection threshold={0.15}>
      <ClientSectionContent />
    </LazySection>
  )
}

export default SectionStack
