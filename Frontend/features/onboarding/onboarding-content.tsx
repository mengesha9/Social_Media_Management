"use client"

import { useOnboarding } from "@/context/onboarding/onboarding-provider"
import { BusinessGoalsForm } from "@/features/onboarding/content-steps/business-goals-form"
import { DemoRegistrationForm } from "@/features/onboarding/content-steps/demo-registration-form"
import { InteractionReviewForm } from "@/features/onboarding/content-steps/interaction-review-form"
import { PostReviewForm } from "@/features/onboarding/content-steps/post-review-form"
import { PublicInspirationForm } from "@/features/onboarding/content-steps/public-inspiration-form"
import { ReplyReviewForm } from "@/features/onboarding/content-steps/reply-review-form"
import { SocialMediaForm } from "@/features/onboarding/content-steps/social-media-form"

export function OnboardingContent() {
  const { activeStepSlug, content } = useOnboarding()

  const activeStep = content.content?.find(
    (step) => step.slug === activeStepSlug
  )

  const link = content.content?.[3]?.additionalDetails?.[0] || "digitaltwin"

  const renderContent = () => {
    switch (activeStepSlug) {
      case "social-media":
        return <SocialMediaForm />
      case "business-goals":
        return <BusinessGoalsForm />
      case "public-inspiration":
        return <PublicInspirationForm />
      case "demo-registration":
        return <DemoRegistrationForm link={`team/squib/${link}`} />
      case "post-review":
        return <PostReviewForm />
      case "reply-review":
        return <ReplyReviewForm />
      case "interaction-review":
        return <InteractionReviewForm />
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
