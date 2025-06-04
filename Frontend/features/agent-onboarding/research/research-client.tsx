"use client"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import Logo from "@/components/interface/logo"
import SignOutPendingAccess from "@/features/accounts/pending-access/sign-out-pending-access"
import { UserInfo } from "@/types/user"
import { BuildingIcon, CalendarIcon, SearchIcon } from "lucide-react"
import { useState } from "react"
import AuthenticationForm from "./authentication-form"
import BusinessGoalsForm from "./business-goals-form"
import ContentForm from "./content-form"
import { DemoRegistrationForm } from "@/features/onboarding/content-steps/demo-registration-form"

export default function ResearchClient({ user }: { user: UserInfo }) {
  const { business, onboardingProcess: process } = user

  console.log("business: ", business)
  console.log("process: ", process)

  const [currentView, setCurrentView] = useState<
    "social-media" | "business-goals" | "content-research" | "demo-registration"
  >("social-media")
  const [isAnimatingOut, setIsAnimatingOut] = useState(false)
  const [isBusinessDisabled, setIsBusinessDisabled] = useState(
    user.onboardingProcess?.credentials.twitterPassword ? false : true
  )
  const [isDemoDisabled] = useState(user.business?.agentFocus ? false : true)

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
                isBusinessDisabled={isBusinessDisabled}
                isDemoDisabled={isDemoDisabled}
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
                setIsBusinessDisabled={setIsBusinessDisabled}
              />
            </div>
          )}
          {currentView === "business-goals" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <BusinessGoalsForm user={user} />
            </div>
          )}
          {currentView === "content-research" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <ContentForm business={business} />
            </div>
          )}
          {currentView === "demo-registration" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <DemoRegistrationForm link={"team/squib/digitaltwin"} />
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
  isBusinessDisabled: boolean
  isDemoDisabled: boolean
}

export const ResearchMenuItems = ({
  currentView,
  setCurrentView,
  isBusinessDisabled,
  isDemoDisabled,
}: ResearchMenuItemsProps) => {
  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        className={`${currentView === "social-media" ? "cursor-default" : "cursor-pointer"} animate-content-up-1 flex gap-4 rounded-md border p-3 transition-all duration-300`}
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
            Connect your Twitter account to help us analyze your current social
            media presence and engagement patterns.
          </p>
        </div>
      </button>
      <button
        type="button"
        disabled={isBusinessDisabled}
        className={`${currentView === "business-goals" ? "cursor-default" : "cursor-pointer disabled:cursor-default"} animate-content-up-2 group rounded-md border p-3 transition-all duration-300`}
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
              Share your business objectives, target audience, and brand voice
              to help us tailor your AI agent&apos;s communication style.
            </p>
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={isBusinessDisabled}
        className={`${currentView === "content-research" ? "cursor-default" : "cursor-pointer disabled:cursor-default"} animate-content-up-3 group rounded-md border p-3 transition-all duration-300`}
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
              Identify successful content examples and competitors that inspire
              you to help shape your AI agent&apos;s content strategy.
            </p>
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={isDemoDisabled}
        className={`${currentView === "demo-registration" ? "cursor-default" : "cursor-pointer disabled:cursor-default"} animate-content-up-4 group rounded-md border p-3 transition-all duration-300`}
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
            <h3 className="text-md font-medium">Demo Registration</h3>
            <p className="text-muted-foreground text-sm">
              Schedule a demo with our team to explore how our platform can
              transform your business workflow and boost productivity.
            </p>
          </div>
        </div>
      </button>
    </div>
  )
}
