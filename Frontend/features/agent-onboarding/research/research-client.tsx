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
      <div className="flex h-fit min-h-screen px-4 py-6 lg:px-8">
        <div className="w-72 flex-shrink-0 pr-4 lg:w-96 lg:pr-6">
          <div className="sticky top-6 h-fit">
            <div className="flex flex-1 flex-col gap-6">
              <div className="flex flex-col gap-6 lg:gap-12">
                <Link href="/">
                  <SquibIcon className="w-25" />
                </Link>
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-medium">
                    Research & Integration Setup
                  </h2>
                  <p className="text-muted-foreground text-sm">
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
              <SignOutPendingAccess />
            </div>
          </div>
        </div>
        <div className="bg-background flex flex-grow flex-col rounded-md border p-4 lg:p-6">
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
    <div className="flex flex-col gap-4">
      <button
        type="button"
        className={`${currentView === "social-media" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer"} animate-content-up-1 flex items-start gap-2 rounded-md border p-2 transition-all duration-50 lg:gap-4 lg:p-3`}
        onClick={() => {
          if (currentView === "social-media") {
            return
          }
          setCurrentView("social-media")
        }}
      >
        <div
          className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5 ${currentView === "social-media" ? "shadow-xs" : "shadow-none"} `}
        >
          <TwitterIcon className="h-4 w-4 lg:h-5 lg:w-5" />
        </div>
        <div className="flex flex-col text-left">
          <h3 className="font-medium">Connect Account</h3>
          <p className="text-muted-foreground text-sm">
            Connect your X account.
          </p>
        </div>
        <div
          className={`${completedSteps.socialMedia ? "opacity-100" : "opacity-0"} ml-auto flex flex-shrink-0 items-center justify-center transition-opacity duration-150`}
        >
          <div className="bg-success-background border-success-border rounded-full border p-1">
            <CheckIcon className="text-success h-3 w-3 lg:h-4 lg:w-4" />
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.socialMedia}
        className={`${currentView === "business-goals" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-2 group rounded-md border p-2 transition-all duration-50 lg:p-3`}
        onClick={() => {
          if (currentView === "business-goals") {
            return
          }
          setCurrentView("business-goals")
        }}
      >
        <div className="flex items-start gap-4 group-disabled:opacity-50">
          <div
            className={`bg-background flex items-center justify-center rounded-md border p-2 lg:p-2.5 ${currentView === "business-goals" ? "shadow-xs" : "shadow-none"} `}
          >
            <BuildingIcon className="h-4 w-4 lg:h-5 lg:w-5" />
          </div>
          <div className="flex flex-col text-left">
            <h3 className="font-medium">Business Goals</h3>
            <p className="text-muted-foreground text-sm">
              Help us tailor your agent to fit your goals.
            </p>
          </div>
          <div
            className={`${completedSteps.businessGoals ? "opacity-100" : "opacity-0"} ml-auto flex flex-shrink-0 items-center justify-center transition-opacity duration-150`}
          >
            <div className="bg-success-background border-success-border rounded-full border p-1">
              <CheckIcon className="text-success h-3 w-3 lg:h-4 lg:w-4" />
            </div>
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.businessGoals}
        className={`${currentView === "content-research" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-3 group rounded-md border p-2 transition-all duration-50 lg:p-3`}
        onClick={() => {
          if (currentView === "content-research") {
            return
          }
          setCurrentView("content-research")
        }}
      >
        <div className="flex items-start gap-4 group-disabled:opacity-50">
          <div
            className={`bg-background flex items-center justify-center rounded-md border p-2 lg:p-2.5 ${currentView === "content-research" ? "shadow-xs" : "shadow-none"} `}
          >
            <SearchIcon className="h-4 w-4 lg:h-5 lg:w-5" />
          </div>
          <div className="flex flex-col text-left">
            <h3 className="font-medium">Content</h3>
            <p className="text-muted-foreground text-sm">
              Add sources for your agent.
            </p>
          </div>
          <div
            className={`${completedSteps.contentResearch ? "opacity-100" : "opacity-0"} ml-auto flex flex-shrink-0 items-center justify-center transition-opacity duration-150`}
          >
            <div className="bg-success-background border-success-border rounded-full border p-1">
              <CheckIcon className="text-success h-3 w-3 lg:h-4 lg:w-4" />
            </div>
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.contentResearch}
        className={`${currentView === "demo-registration" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-4 group rounded-md border p-2 transition-all duration-50 lg:p-3`}
        onClick={() => {
          if (currentView === "demo-registration") {
            return
          }
          setCurrentView("demo-registration")
        }}
      >
        <div className="flex items-start gap-4 group-disabled:opacity-50">
          <div
            className={`bg-background flex items-center justify-center rounded-md border p-2 lg:p-2.5 ${currentView === "demo-registration" ? "shadow-xs" : "shadow-none"} `}
          >
            <CalendarIcon className="h-4 w-4 lg:h-5 lg:w-5" />
          </div>
          <div className="flex flex-col text-left">
            <h3 className="font-medium">Curation</h3>
            <p className="text-muted-foreground text-sm">
              Schedule your first curation.
            </p>
          </div>
        </div>
      </button>
    </div>
  )
}
