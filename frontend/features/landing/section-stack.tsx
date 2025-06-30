import { LazySection } from "./components/lazy-section"
import { Suspense, lazy, memo, useState, useRef, useEffect } from "react"
import { Skeleton } from "@/components/ui/skeleton"

// Pre-load components statically, but use lazy to defer execution with better error handling
const SectionPreview = lazy(() => 
  import("./section-preview")
    .then(mod => ({ default: mod.default }))
    .catch(() => ({ default: () => <div>Error loading preview</div> }))
)

const SectionContent = lazy(() =>
  import("./components/enriched-lead")
    .then(mod => ({ default: mod.SectionContent }))
    .catch(() => ({ default: () => <div>Error loading content</div> }))
)

const SectionChat = lazy(() =>
  import("./components/chat")
    .then(mod => ({ default: mod.default }))
    .catch(() => ({ default: () => <div>Error loading chat</div> }))
)

// A lightweight loading component to reduce unnecessary complexity
const SkeletonLoader = memo(({ className = "" }: { className?: string }) => (
  <Skeleton className={`${className} w-full`} />
))

// Custom hook to only load components when they become visible
const useVisibilityLoading = (threshold = 0.1) => {
  const [isVisible, setIsVisible] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Once visible, keep it visible without observing again
    if (isVisible) return
    
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { threshold, rootMargin: "100px" }
    )
    
    if (ref.current) {
      observer.observe(ref.current)
    }
    
    return () => observer.disconnect()
  }, [isVisible, threshold])

  return { isVisible, ref }
}

// Component that only loads its children when visible
interface VisibilityWrapperProps {
  children: React.ReactNode;
  className?: string;
}

const VisibilityWrapper = memo(({ children, className = "" }: VisibilityWrapperProps) => {
    const { isVisible, ref } = useVisibilityLoading(0.1)
  
    return (
      <div ref={ref} className={className}>
        {isVisible ? children : <SkeletonLoader className="h-[400px]" />}
      </div>
    )
})

const ClientSectionContent = memo(() => {
  return (
    <div
      className="grid w-full grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-2 mx-auto"
      style={{ maxWidth: "1400px" }}
    >
      {/* LEFT COLUMN */}
      <div className="flex flex-col items-center justify-start h-full">
        <div className="text-left sm:text-center px-4 sm:px-6">
          <p className="text-[#9153C5] font-medium pb-2 sm:pb-0">
            Unstoppable insight. Unfair advantage.
          </p>
          <h3 className="text-3xl sm:text-4xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 mt-2 pb-3 sm:pb-2">
            <div className="block sm:hidden">
              <p>Know Your Leads</p>
              <p>Like Never Before</p>
            </div>
            <div className="hidden sm:block">
              <p>Know Your Leads Like</p>
              <p>Never Before</p>
            </div>
          </h3>
          <p className="text-muted-foreground mt-2 max-w-lg">
            Unlock deep, human-level lead profiles - demographics, intent, style, and signals your competitors can't even touch.
          </p>
        </div>

        {/* Profile panel */}
        <div className="w-full flex-grow overflow-hidden">
          <VisibilityWrapper className="h-full">
            <Suspense fallback={<SkeletonLoader className="h-[400px]" />}>
              <SectionContent className="h-auto"/>
            </Suspense>
          </VisibilityWrapper>
        </div>
      </div>

      {/* RIGHT COLUMN */}
      <div className="flex flex-col items-center justify-start h-full">
        <div className="text-left sm:text-center px-4 sm:px-6">
          <p className="text-[#9153C5] font-medium pb-2 sm:pb-0">
            Learn the Persona
          </p>
          <h3 className="text-3xl sm:text-4xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 mt-2 pb-3 sm:pb-2">
            <p>Practice the Pitch,</p>
            <p>Perfect the Close</p>
          </h3>
          <p className="text-muted-foreground mt-2 max-w-lg">
            Rehearse your pitch against enriched lead profiles to convert
            faster and sell smarter.
          </p>
        </div>

        {/* Chat panel */}
        <div className="w-full flex-grow overflow-hidden">
          <VisibilityWrapper className="h-full">
            <Suspense fallback={<SkeletonLoader className="h-[400px]" />}>
              <SectionChat />
            </Suspense>
          </VisibilityWrapper>
        </div>
      </div>
    </div>
  )
})

const SectionStack: React.FC = () => (
  <LazySection threshold={0.2}>
    <ClientSectionContent />
  </LazySection>
)

export default SectionStack
