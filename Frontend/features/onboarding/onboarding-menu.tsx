import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  OnboardingContent,
  useOnboarding,
} from "@/context/onboarding/onboarding-provider"
import { cn } from "@/utils/ui/utils"

export function OnboardingMenu({ items }: { items: OnboardingContent[] }) {
  const {
    activeStepSlug,
    setActiveStepSlug,
    allStepsOneCompleted,
    userStep,
    displayBusinessInterest,
  } = useOnboarding()

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex flex-col gap-4">
        {items.map((item, index) => {
          const isActive = activeStepSlug === item.slug
          const isDemoRegistration = item.slug === "demo-registration"
          const isDisabled =
            (allStepsOneCompleted && userStep === 1 && !isDemoRegistration) ||
            (isDemoRegistration && !allStepsOneCompleted && userStep === 1)
          const isBusinessInterest = item.slug === "business-goals"
          const shouldHideMenuItem =
            isBusinessInterest && !displayBusinessInterest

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
                  : "group border-transparent bg-transparent opacity-90 hover:border-gray-200 hover:bg-gray-100 hover:opacity-100 hover:shadow-xs",
                isDisabled &&
                  "cursor-not-allowed opacity-50 hover:border-transparent hover:bg-transparent hover:opacity-50 hover:shadow-none"
              )}
              onClick={() => !isDisabled && setActiveStepSlug(item.slug ?? "")}
            >
              <div
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-md border border-gray-200 bg-white group-hover:shadow-xs",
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
      <div>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">Contact Support</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Onboarding</DialogTitle>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
