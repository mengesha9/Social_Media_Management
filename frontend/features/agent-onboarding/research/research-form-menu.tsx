"use client"
import React from "react"
import { useResearch } from "./research-provider"
import {
  BookIcon,
  CheckCircleIcon,
  TargetIcon,
  UserIcon,
  Volume2Icon,
  RulerIcon,
} from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { getPlatformConfig } from "../configuration/platform-config"

export default function ResearchFormMenu({ 
  setIsDrawerOpen 
}: { 
  setIsDrawerOpen: (open: boolean) => void 
}) {
  const {
    formStep,
    handleSetFormStep,
    didValuesLoad,
    isReviewAvailable,
    uploadingFiles,
    platform,
  } = useResearch()

  const config = getPlatformConfig(platform)

  const handleStepChange = (step: number) => {
    handleSetFormStep(step)
    setIsDrawerOpen(false)
  }

  return (
    <nav>
      <ul
        className={`flex flex-col gap-2 transition-opacity duration-100 ${didValuesLoad ? (uploadingFiles.length > 0 ? "pointer-events-none opacity-50" : "") : "pointer-events-none opacity-50"}`}
      >
        <FormMenuItem
          isActive={formStep === 0}
          onClick={() => handleStepChange(0)}
          label={config.basicInformation.title}
          description={config.basicInformation.description}
          icon={<UserIcon className="size-5 lg:size-6" />}
        />
        <FormMenuItem
          isActive={formStep === 1}
          onClick={() => handleStepChange(1)}
          label={config.goals.title}
          description={config.goals.description}
          icon={<TargetIcon className="size-5 lg:size-6" />}
        />
        <FormMenuItem
          isActive={formStep === 2}
          onClick={() => handleStepChange(2)}
          label={config.voice.title}
          description={config.voice.description}
          icon={<Volume2Icon className="size-5 lg:size-6" />}
        />
        {platform === "linkedin" && (
          <FormMenuItem
            isActive={formStep === 3}
            onClick={() => handleStepChange(3)}
            label="Post Length"
            description="Configure the typical length of your posts"
            icon={<RulerIcon className="size-5 lg:size-6" />}
          />
        )}
        <FormMenuItem
          isActive={formStep === 4}
          onClick={() => handleStepChange(4)}
          label={config.references.title}
          description={config.references.description}
          icon={<BookIcon className="size-5 lg:size-6" />}
        />
        {isReviewAvailable ? (
          <FormMenuItem
            isActive={formStep === 5}
            onClick={() => handleStepChange(5)}
            label="Review"
            description="Review and finalize your agent configuration"
            icon={<CheckCircleIcon className="size-5 lg:size-6" />}
          />
        ) : (
          <Tooltip>
            <TooltipTrigger>
              <li
                data-target-hover={"true"}
                className={`flex cursor-default items-start gap-1.5 rounded-md border p-1.5 opacity-50 max-lg:px-3 lg:gap-2 lg:p-2`}
              >
                <div className={`text-foreground/85 rounded-md border p-2 max-lg:hidden`}>
                  <CheckCircleIcon className="size-5 lg:size-6" />
                </div>

                <div className="flex flex-col items-start justify-start">
                  <h4 className={`text-foreground/85 font-medium`}>Review</h4>
                  <p className={`text-muted-foreground/85 text-sm text-left`}>
                    Review and finalize your agent configuration
                  </p>
                </div>
              </li>
            </TooltipTrigger>
            <TooltipContent>
              <p>All required fields must be completed before you can review your agent.</p>
            </TooltipContent>
          </Tooltip>
        )}
      </ul>
    </nav>
  )
}

const FormMenuItem = ({
  onClick,
  label,
  description,
  icon,
  isActive,
  completedSteps = 0,
}: {
  onClick: () => void
  label: string
  description: string
  icon: React.ReactNode
  isActive: boolean
  completedSteps?: number
}) => {
  return (
    <li
      onClick={isActive ? undefined : onClick}
      className={`${isActive ? "bg-accent shadow-sm" : "hover:bg-accent cursor-pointer"} flex items-start gap-1.5 rounded-md border p-2 transition-colors duration-100 max-lg:px-3 lg:gap-2`}
    >
      <div
        className={`${isActive ? "bg-muted text-primary" : "text-foreground/85"} rounded-md border p-2 transition-colors duration-100 max-lg:hidden`}
      >
        {icon}
      </div>

      <div className="flex flex-col">
        <h4
          className={`${isActive ? "text-foreground" : "text-foreground/85"} font-medium transition-colors duration-100`}
        >
          {label}
        </h4>
        <p
          className={`${isActive ? "text-muted-foreground" : "text-muted-foreground/85"} text-sm transition-colors duration-100`}
        >
          {description}
        </p>
      </div>
    </li>
  )
}
