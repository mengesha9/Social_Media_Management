"use client"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import SignOutPendingAccess from "@/features/accounts/pending-access/sign-out-pending-access"
import { UserInfo } from "@/types/user"
import { BuildingIcon, CalendarIcon, CheckIcon, SearchIcon } from "lucide-react"
import { useState } from "react"
import AuthenticationForm from "./authentication-form"
import BusinessGoalsForm from "./business-goals-form"
import ContentForm from "./content-form"
import { DemoRegistrationForm } from "@/features/onboarding/content-steps/demo-registration-form"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"

export default function ResearchClient({ user }: { user: UserInfo }) {
  const [currentView, setCurrentView] = useState<
    "social-media" | "business-goals" | "content-research" | "demo-registration"
  >("social-media")
  const [isAnimatingOut, setIsAnimatingOut] = useState(false)
  const [completedSteps, setCompletedSteps] = useState({
    socialMedia: !!user.onboardingProcess?.credentials.twitterUsername,
    businessGoals: !!user.business?.name && !!user.business?.postLength,
    contentResearch:
      !!user.business?.inspirationFiles?.length ||
      !!user.business?.inspirationAccounts?.length ||
      !!user.business?.inspirationWebsites?.length,
    demoRegistration: !!user.business?.name,
  })

  const handleViewChange = (
    view:
      | "social-media"
      | "business-goals"
      | "content-research"
      | "demo-registration"
  ) => {
    setIsAnimatingOut(true)
    setTimeout(() => {
      setCurrentView(view)
      setIsAnimatingOut(false)
    }, 50)
  }

  // Function to navigate to the next step after form completion
  const navigateToNextStep = (currentStep: "social-media" | "business-goals" | "content-research") => {
    const nextStepMap = {
      "social-media": "business-goals",
      "business-goals": "content-research",
      "content-research": "demo-registration",
    } as const
    
    handleViewChange(nextStepMap[currentStep])
  }

  return (
    <div className="bg-accent-background flex h-fit flex-col">
      <div className="flex h-fit min-h-screen flex-col px-3 py-4 sm:px-4 sm:py-6 lg:flex-row lg:px-8">
        <div className="w-full flex-shrink-0 pb-4 sm:pb-6 lg:w-72 lg:pr-4 lg:pb-0 xl:w-96 xl:pr-6">
          <div className="h-fit lg:sticky lg:top-6">
            <div className="flex flex-1 flex-col gap-4 sm:gap-6">
              <div className="flex flex-col gap-4 sm:gap-6 lg:gap-12">
                <Link href="/">
                  <SquibIcon className="w-20 sm:w-25" />
                </Link>
                <div className="block lg:hidden">
                  <SignOutPendingAccess />
                </div>
                <div className="flex flex-col gap-2">
                  <h2 className="text-base font-medium sm:text-lg">
                    Research & Integration Setup
                  </h2>
                  <p className="text-muted-foreground text-xs sm:text-sm">
                    Let&apos;s understand your business better by connecting
                    your social accounts and gathering key information to create
                    your personalized AI agent.
                  </p>
                </div>
              </div>
              <ResearchMenuItems
                completedSteps={completedSteps}
                currentView={currentView}
                setCurrentView={handleViewChange}
              />
            </div>
          </div>
        </div>
        <div className="bg-background flex flex-grow flex-col rounded-md border p-3 sm:p-4 lg:p-6">
          {currentView === "social-media" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <AuthenticationForm
                user={user}
                setCompletedSteps={setCompletedSteps}
                completedSteps={completedSteps}
                onComplete={() => navigateToNextStep("social-media")}
              />
            </div>
          )}
          {currentView === "business-goals" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <BusinessGoalsForm
                user={user}
                setCompletedSteps={setCompletedSteps}
                onComplete={() => navigateToNextStep("business-goals")}
              />
            </div>
          )}
          {currentView === "content-research" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <ContentForm 
                user={user} 
                setCompletedSteps={setCompletedSteps} 
                onComplete={() => navigateToNextStep("content-research")}
              />
            </div>
          )}
          {currentView === "demo-registration" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <DemoRegistrationForm link={"team/squib/curation1"} />
            </div>
          )}
        </div>
        <div className="hidden lg:block lg:pl-4 xl:pl-6">
          <div className="sticky top-6">
            <SignOutPendingAccess />
          </div>
        </div>
      </div>
    </div>
  )
}

interface ResearchMenuItemsProps {
  currentView:
    | "social-media"
    | "business-goals"
    | "content-research"
    | "demo-registration"
  setCurrentView: (
    view:
      | "social-media"
      | "business-goals"
      | "content-research"
      | "demo-registration"
  ) => void
  completedSteps: {
    socialMedia: boolean
    businessGoals: boolean
    contentResearch: boolean
    demoRegistration: boolean
  }
}

export const ResearchMenuItems = ({
  currentView,
  setCurrentView,
  completedSteps,
}: ResearchMenuItemsProps) => {
  return (
    <div className="flex flex-col gap-2 sm:gap-4">
      <button
        type="button"
        className={`${currentView === "social-media" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer"} animate-content-up-1 flex items-start gap-2 rounded-md border p-2 transition-all duration-50 sm:gap-3 sm:p-2 lg:gap-4 lg:p-3`}
        onClick={() => {
          if (currentView === "social-media") {
            return
          }
          setCurrentView("social-media")
        }}
      >
        <div
          className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-1.5 sm:p-2 lg:p-2.5 ${currentView === "social-media" ? "shadow-xs" : "shadow-none"} `}
        >
          <TwitterIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5" />
        </div>
        <div className="flex flex-col text-left">
          <h3 className="text-sm font-medium sm:text-base">Connect Account</h3>
          <p className="text-muted-foreground text-xs sm:text-sm">
            Connect your X account.
          </p>
        </div>
        <div
          className={`${completedSteps.socialMedia ? "opacity-100" : "opacity-0"} ml-auto flex flex-shrink-0 items-center justify-center transition-opacity duration-150`}
        >
          <div className="bg-success-background border-success-border rounded-full border p-0.5 sm:p-1">
            <CheckIcon className="text-success h-2.5 w-2.5 sm:h-3 sm:w-3 lg:h-4 lg:w-4" />
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.socialMedia}
        className={`${currentView === "business-goals" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-2 group rounded-md border p-2 transition-all duration-50 sm:p-2 lg:p-3`}
        onClick={() => {
          if (currentView === "business-goals") {
            return
          }
          setCurrentView("business-goals")
        }}
      >
        <div className="flex items-start gap-2 group-disabled:opacity-50 sm:gap-3 lg:gap-4">
          <div
            className={`bg-background flex items-center justify-center rounded-md border p-1.5 sm:p-2 lg:p-2.5 ${currentView === "business-goals" ? "shadow-xs" : "shadow-none"} `}
          >
            <BuildingIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5" />
          </div>
          <div className="flex flex-col text-left">
            <h3 className="text-sm font-medium sm:text-base">Business Goals</h3>
            <p className="text-muted-foreground text-xs sm:text-sm">
              Help us tailor your agent to fit your goals.
            </p>
          </div>
          <div
            className={`${completedSteps.businessGoals ? "opacity-100" : "opacity-0"} ml-auto flex flex-shrink-0 items-center justify-center transition-opacity duration-150`}
          >
            <div className="bg-success-background border-success-border rounded-full border p-0.5 sm:p-1">
              <CheckIcon className="text-success h-2.5 w-2.5 sm:h-3 sm:w-3 lg:h-4 lg:w-4" />
            </div>
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.businessGoals}
        className={`${currentView === "content-research" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-3 group rounded-md border p-2 transition-all duration-50 sm:p-2 lg:p-3`}
        onClick={() => {
          if (currentView === "content-research") {
            return
          }
          setCurrentView("content-research")
        }}
      >
        <div className="flex items-start gap-2 group-disabled:opacity-50 sm:gap-3 lg:gap-4">
          <div
            className={`bg-background flex items-center justify-center rounded-md border p-1.5 sm:p-2 lg:p-2.5 ${currentView === "content-research" ? "shadow-xs" : "shadow-none"} `}
          >
            <SearchIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5" />
          </div>
          <div className="flex flex-col text-left">
            <h3 className="text-sm font-medium sm:text-base">Content</h3>
            <p className="text-muted-foreground text-xs sm:text-sm">
              Add sources for your agent.
            </p>
          </div>
          <div
            className={`${completedSteps.contentResearch ? "opacity-100" : "opacity-0"} ml-auto flex flex-shrink-0 items-center justify-center transition-opacity duration-150`}
          >
            <div className="bg-success-background border-success-border rounded-full border p-0.5 sm:p-1">
              <CheckIcon className="text-success h-2.5 w-2.5 sm:h-3 sm:w-3 lg:h-4 lg:w-4" />
            </div>
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.contentResearch}
        className={`${currentView === "demo-registration" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-4 group rounded-md border p-2 transition-all duration-50 sm:p-2 lg:p-3`}
        onClick={() => {
          if (currentView === "demo-registration") {
            return
          }
          setCurrentView("demo-registration")
        }}
      >
        <div className="flex items-start gap-2 group-disabled:opacity-50 sm:gap-3 lg:gap-4">
          <div
            className={`bg-background flex items-center justify-center rounded-md border p-1.5 sm:p-2 lg:p-2.5 ${currentView === "demo-registration" ? "shadow-xs" : "shadow-none"} `}
          >
            <CalendarIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5" />
          </div>
          <div className="flex flex-col text-left">
            <h3 className="text-sm font-medium sm:text-base">Curation</h3>
            <p className="text-muted-foreground text-xs sm:text-sm">
              Schedule your first curation.
            </p>
          </div>
        </div>
      </button>
    </div>
  )
}
