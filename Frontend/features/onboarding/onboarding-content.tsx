"use client"

import { useOnboarding } from "@/context/onboarding/onboarding-provider"
import { BusinessGoalsForm } from "./content-steps/business-goals-form"
import { PublicInspirationForm } from "./content-steps/public-inspiration-form"
import { SocialMediaForm } from "./content-steps/social-media-form"

export function OnboardingContent() {
  const { activeStepSlug, content } = useOnboarding()

  const activeStep = content.content?.find(
    (step) => step.slug === activeStepSlug
  )

  const renderContent = () => {
    switch (activeStepSlug) {
      case "social-media":
        return <SocialMediaForm />
      case "business-goals":
        return <BusinessGoalsForm />
      case "public-inspiration":
        return <PublicInspirationForm />
      case "demo-registration":
        return <p>Demo Registration</p>
      default:
        return null
    }
  }

  return (
    <div className="col-span-9 h-full rounded-md border border-gray-200 bg-white p-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">{activeStep?.title}</h3>
        <p className="text-sm text-gray-600">{activeStep?.description}</p>
      </div>
      <div className="mt-6 flex flex-col gap-4">{renderContent()}</div>
    </div>
  )
}
