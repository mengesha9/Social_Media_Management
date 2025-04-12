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
        <Suspense fallback={<Skeleton className="h-full w-full" />}>
          <SectionContent />
        </Suspense>
      </div>
      <div className="mr-10 flex h-full flex-col justify-center gap-4">
        <div className="flex h-1/2 w-full flex-col justify-end">
          <Suspense fallback={<Skeleton className="h-full w-full" />}>
            <SectionChat className="h-full w-full" />
          </Suspense>
        </div>
        <div className="h-1/2 w-full">
          <Suspense fallback={<Skeleton className="h-full w-full" />}>
            <SectionPreview className="h-full w-full" />
          </Suspense>
        </div>
      </div>
    </div>
  )
}

const SectionStack = () => {
  return (
    <LazySection>
      <div className="mb-10 text-center">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Streamlined Lead Intelligence
        </h2>
        <p className="text-muted-foreground mx-auto mt-4 max-w-2xl text-lg">
          Gain deep insights into your leads with enriched data and intelligent
          conversation.
        </p>
      </div>
      <ClientSectionContent />
    </LazySection>
  )
}

export default SectionStack
