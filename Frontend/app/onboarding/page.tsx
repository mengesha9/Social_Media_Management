import { OnboardingProvider } from "@/context/onboarding/onboarding-provider"
import { OnboardingContent } from "@/features/onboarding/onboarding-content"
import { OnboardingHeader } from "@/features/onboarding/onboarding-header"

export default function OnboardingPage() {
  return (
    <OnboardingProvider>
      <div className="relative grid min-h-screen grid-cols-12 bg-gray-50 p-8">
        <div className="col-span-3 flex flex-col gap-8 pr-6">
          <div className="sticky top-8 flex flex-1 flex-col">
            <OnboardingHeader />
          </div>
        </div>
        <OnboardingContent />
      </div>
    </OnboardingProvider>
  )
}
