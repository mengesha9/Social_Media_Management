"use client"

import {
  OnboardingContent,
  useOnboarding,
} from "@/context/onboarding/onboarding-provider"
import { cn } from "@/utils/ui/utils"

export function OnboardingMenu({ items }: { items: OnboardingContent[] }) {
  const {
    activeStepSlug,
    setActiveStepSlug,
    displayBusinessInterest,
    displayGeneratedContent,
    authenticated,
  } = useOnboarding()

  return (
    <div className="flex h-full flex-1 flex-col justify-between">
      <div className="flex flex-col gap-4">
        {items.map((item, index) => {
          const isActive = activeStepSlug === item.slug
          const isBusinessInterest = item.slug === "business-goals"
          const shouldHideMenuItem =
            isBusinessInterest && !displayBusinessInterest
          const isDisabled =
            !displayGeneratedContent &&
            (item.slug === "post-review" || item.slug === "reply-review")

          // Don't render the menu item if it should be hidden
          if (shouldHideMenuItem) {
            return null
          }

          return (
            <button
              key={index}
              type="button"
              disabled={isDisabled}
              className={cn(
                "flex cursor-pointer gap-4 rounded-md border p-3 transition-all duration-300",
                isActive
                  ? "border-gray-200 bg-gray-100 shadow-xs"
                  : !isDisabled &&
                      "group border-transparent bg-transparent opacity-90 hover:border-gray-200 hover:bg-gray-100 hover:opacity-100 hover:shadow-xs",
                isDisabled &&
                  "cursor-not-allowed border-transparent bg-transparent opacity-80"
              )}
              onClick={() => {
                if (!isDisabled) {
                  setActiveStepSlug(item.slug ?? "")
                }
              }}
            >
              <div
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-md border border-gray-200 bg-white",
                  !isDisabled && "group-hover:shadow-xs",
                  isActive && "shadow-xs"
                )}
              >
                <item.icon className="h-5 w-5" />
              </div>
              <div className="flex flex-1 flex-col gap-1 text-left">
                <h3 className="text-md font-medium">{item.title}</h3>
                <p className="text-sm text-gray-600">{item.description}</p>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
