"use client"
import React from "react"
import { useResearch } from "./research-provider"
import {
  BookIcon,
  CheckCircleIcon,
  TargetIcon,
  UserIcon,
  Volume2Icon,
} from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { getPlatformConfig } from "../../configuration/platform-config"

export default function ResearchFormMenu() {
  const {
    formStep,
    handleSetFormStep,
    didValuesLoad,
    isReviewAvailable,
    uploadingFiles,
    platform,
  } = useResearch()

  const config = getPlatformConfig(platform)

  return (
    <nav>
      <ul
        className={`flex flex-col gap-2 transition-opacity duration-100 ${didValuesLoad ? (uploadingFiles.length > 0 ? "pointer-events-none opacity-50" : "") : "pointer-events-none opacity-50"}`}
      >
        <FormMenuItem
          isActive={formStep === 0}
          onClick={() => handleSetFormStep(0)}
          label={config.basicInformation.title}
          description={config.basicInformation.description}
          icon={<UserIcon className="size-5 lg:size-6" />}
        />
        <FormMenuItem
          isActive={formStep === 1}
          onClick={() => handleSetFormStep(1)}
          label={config.goals.title}
          description={config.goals.description}
          icon={<TargetIcon className="size-5 lg:size-6" />}
        />
        <FormMenuItem
          isActive={formStep === 2}
          onClick={() => handleSetFormStep(2)}
          label={config.voice.title}
          description={config.voice.description}
          icon={<Volume2Icon className="size-5 lg:size-6" />}
        />
        <FormMenuItem
          isActive={formStep === 3}
          onClick={() => handleSetFormStep(3)}
          label={config.references.title}
          description={config.references.description}
          icon={<BookIcon className="size-5 lg:size-6" />}
        />
        {isReviewAvailable ? (
          <li
            onClick={() => handleSetFormStep(4)}
            className={`${formStep === 4 ? "bg-accent shadow-sm" : "hover:bg-accent cursor-pointer"} flex items-start gap-1.5 rounded-md border p-2 transition-colors duration-100 max-lg:px-3 lg:gap-2`}
          >
            <div
              className={`${formStep === 4 ? "bg-muted text-primary" : "text-foreground/85"} rounded-md border p-2 transition-colors duration-100 max-lg:hidden`}
            >
              <CheckCircleIcon className="size-5 lg:size-6" />
            </div>

            <div className="flex flex-col">
              <h4
                className={`${formStep === 4 ? "text-foreground" : "text-foreground/85"} font-medium transition-colors duration-100`}
              >
                Review
              </h4>
              <p
                className={`${formStep === 4 ? "text-muted-foreground" : "text-muted-foreground/85"} text-sm transition-colors duration-100`}
              >
                Review the information entered for your Persona.
              </p>
            </div>
          </li>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <li
                data-target-hover={"true"}
                className={`flex cursor-default items-start gap-1.5 rounded-md border p-1.5 opacity-50 max-lg:px-3 lg:gap-2 lg:p-2`}
              >
                <div
                  className={`text-foreground/85 rounded-md border p-2 max-lg:hidden`}
                >
                  <CheckCircleIcon className="size-5 lg:size-6" />
                </div>

                <div className="flex flex-col">
                  <h4 className={`text-foreground/85 font-medium`}>Review</h4>
                  <p className={`text-muted-foreground/85 text-sm`}>
                    Review the information entered for your Persona.
                  </p>
                </div>
              </li>
            </TooltipTrigger>
            <TooltipContent>
              <p>
                All required fields must be completed before you can review your
                Persona.
              </p>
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
