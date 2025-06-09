"use client"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import Logo from "@/components/interface/logo"
import SignOutPendingAccess from "@/features/accounts/pending-access/sign-out-pending-access"
import { UserInfo } from "@/types/user"
import { BuildingIcon, CalendarIcon, CheckIcon, SearchIcon } from "lucide-react"
import { useState } from "react"
import AuthenticationForm from "./authentication-form"
import BusinessGoalsForm from "./business-goals-form"
import ContentForm from "./content-form"
import { DemoRegistrationForm } from "@/features/onboarding/content-steps/demo-registration-form"

export default function ResearchClient({ user }: { user: UserInfo }) {
  const [currentView, setCurrentView] = useState<
    "social-media" | "business-goals" | "content-research" | "demo-registration"
  >("social-media")
  const [isAnimatingOut, setIsAnimatingOut] = useState(false)
  const [completedSteps, setCompletedSteps] = useState({
    socialMedia:
      !!user.onboardingProcess?.credentials.twitterUsername &&
      !!user.onboardingProcess?.credentials.twitterEmail &&
      !!user.onboardingProcess?.credentials.twitterPassword,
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

  return (
    <div className="bg-accent-background flex h-fit flex-col">
      <div className="grid h-fit min-h-screen grid-cols-12 p-8">
        <div className="col-span-3 flex flex-col gap-8 pr-6">
          <div className="sticky top-6 h-fit">
            <div className="flex flex-1 flex-col gap-6">
              <div className="flex flex-col gap-12">
                <Logo href="/" />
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
        <div className="bg-background col-span-9 flex flex-col rounded-md border p-6">
          {currentView === "social-media" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <AuthenticationForm
                user={user}
                setCompletedSteps={setCompletedSteps}
                completedSteps={completedSteps}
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
              />
            </div>
          )}
          {currentView === "content-research" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <ContentForm user={user} setCompletedSteps={setCompletedSteps} />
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
        className={`${currentView === "social-media" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer"} animate-content-up-1 flex gap-4 rounded-md border p-3 transition-all duration-50`}
        onClick={() => {
          if (currentView === "social-media") {
            return
          }
          setCurrentView("social-media")
        }}
      >
        <div
          className={`bg-background flex h-12 w-12 items-center justify-center rounded-md border ${currentView === "social-media" ? "shadow-xs" : "shadow-none"} `}
        >
          <TwitterIcon className="h-5 w-5" />
        </div>
        <div className="flex flex-1 flex-col gap-1 text-left">
          <h3 className="text-md font-medium">Social Media Integration</h3>
          <p className="text-muted-foreground text-sm">
            Connect your X account.
          </p>
        </div>
        <div
          className={`${completedSteps.socialMedia ? "opacity-100" : "opacity-0"} flex items-center justify-center transition-opacity duration-150`}
        >
          <div className="bg-success-background border-success-border rounded-full border p-1">
            <CheckIcon className="text-success h-4 w-4" />
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.socialMedia}
        className={`${currentView === "business-goals" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-2 group rounded-md border p-3 transition-all duration-50`}
        onClick={() => {
          if (currentView === "business-goals") {
            return
          }
          setCurrentView("business-goals")
        }}
      >
        <div className="flex gap-4 group-disabled:opacity-50">
          <div
            className={`bg-background flex h-12 w-12 items-center justify-center rounded-md border ${currentView === "business-goals" ? "shadow-xs" : "shadow-none"} `}
          >
            <BuildingIcon className="h-5 w-5" />
          </div>
          <div className="flex flex-1 flex-col gap-1 text-left">
            <h3 className="text-md font-medium">Business Goals</h3>
            <p className="text-muted-foreground text-sm">
              Help us tailor your agent to fit your goals.
            </p>
          </div>
          <div
            className={`${completedSteps.businessGoals ? "opacity-100" : "opacity-0"} flex items-center justify-center transition-opacity duration-150`}
          >
            <div className="bg-success-background border-success-border rounded-full border p-1">
              <CheckIcon className="text-success h-4 w-4" />
            </div>
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.businessGoals}
        className={`${currentView === "content-research" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-3 group rounded-md border p-3 transition-all duration-50`}
        onClick={() => {
          if (currentView === "content-research") {
            return
          }
          setCurrentView("content-research")
        }}
      >
        <div className="flex gap-4 group-disabled:opacity-50">
          <div
            className={`bg-background flex h-12 w-12 items-center justify-center rounded-md border ${currentView === "content-research" ? "shadow-xs" : "shadow-none"} `}
          >
            <SearchIcon className="h-5 w-5" />
          </div>
          <div className="flex flex-1 flex-col gap-1 text-left">
            <h3 className="text-md font-medium">Content Research</h3>
            <p className="text-muted-foreground text-sm">
              Add more sources and inspiration for your agent.
            </p>
          </div>
          <div
            className={`${completedSteps.contentResearch ? "opacity-100" : "opacity-0"} flex items-center justify-center transition-opacity duration-150`}
          >
            <div className="bg-success-background border-success-border rounded-full border p-1">
              <CheckIcon className="text-success h-4 w-4" />
            </div>
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.contentResearch}
        className={`${currentView === "demo-registration" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-4 group rounded-md border p-3 transition-all duration-50`}
        onClick={() => {
          if (currentView === "demo-registration") {
            return
          }
          setCurrentView("demo-registration")
        }}
      >
        <div className="flex gap-4 group-disabled:opacity-50">
          <div
            className={`bg-background flex h-12 w-12 items-center justify-center rounded-md border ${currentView === "demo-registration" ? "shadow-xs" : "shadow-none"} `}
          >
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div className="flex flex-1 flex-col gap-1 text-left">
            <h3 className="text-md font-medium">First curation</h3>
            <p className="text-muted-foreground text-sm">
              Schedule a call with our team to take a quick look at how your
              agent thinks, talks, and behaves.
            </p>
          </div>
        </div>
      </button>
    </div>
  )
}
