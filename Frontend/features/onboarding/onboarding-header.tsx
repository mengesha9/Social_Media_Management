"use client"

import Logo from "@/components/interface/logo"
import { useOnboarding } from "@/context/onboarding/onboarding-provider"
import { OnboardingMenu } from "./onboarding-menu"

export function OnboardingHeader() {
  const { content } = useOnboarding()

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-col gap-12">
        <Logo />
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-medium">{content.title}</h2>
          <p className="text-sm text-gray-700">{content.description}</p>
        </div>
      </div>
      <OnboardingMenu items={content.content ?? []} />
    </div>
  )
}
