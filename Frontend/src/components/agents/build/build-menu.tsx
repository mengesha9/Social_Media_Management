import { LinkIcon, UserCircleIcon } from "@heroicons/react/24/outline"
import { cn } from "@/lib/utils"
import { Cog8ToothIcon, SpeakerWaveIcon } from "@heroicons/react/24/outline"
import React from "react"
import { Progress } from "@/components/ui/progress"

interface BuildMenuProps {
  buildStep: number
  setBuildStep: (step: number) => void
  steps: number
  completedSteps: number
  mode: "build" | "modify"
}

const BuildMenu = ({
  buildStep,
  setBuildStep,
  steps,
  completedSteps,
  mode = "build",
}: BuildMenuProps) => {
  const menuItems = [
    {
      step: 0,
      icon: LinkIcon,
      title: "Connect account",
      description: "Autofill key fields with account",
    },
    {
      step: 1,
      icon: UserCircleIcon,
      title: "Agent profile",
      description: "Build profile to personalize your agent",
    },
    {
      step: 2,
      icon: SpeakerWaveIcon,
      title: "Define voice",
      description: "Tell us how you want your agent to interact with users",
    },
    {
      step: 3,
      icon: Cog8ToothIcon,
      title: "Advanced settings",
      description: "Set preference for performance",
    },
  ]

  return (
    <div className="flex flex-col bg-gray-50 p-4 gap-5 rounded-lg">
      {mode === "build" && (
        <div className="flex flex-row items-center gap-3 justify-between">
          <Progress value={(completedSteps / steps) * 100} />
          <div className="text-xs text-gray-600">
            {Math.round((completedSteps / steps) * 100)}%
          </div>
        </div>
      )}
      <div className="flex flex-col">
        {menuItems.map((item, index) => (
          <button
            key={index}
            className={cn(
              "flex flex-row gap-4 text-left opacity-50",
              buildStep === item.step && "opacity-100"
            )}
            onClick={() => setBuildStep(item.step)}
          >
            <div className="flex flex-col items-center">
              <div className="flex justify-center items-center rounded-md bg-white border border-gray-300 p-2 shadow-sm h-fit w-fit">
                {React.createElement(item.icon, {
                  className: "w-6 h-6 text-gray-500",
                })}
              </div>
              {index !== menuItems.length - 1 && (
                <div className="w-[2px] min-h-6 h-full bg-gray-200 rounded-full my-2" />
              )}
            </div>
            <div className="flex flex-col pb-4">
              <div className="text-sm font-medium text-gray-800">
                {item.title}
              </div>
              <div className="text-sm text-gray-600">{item.description}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

export default BuildMenu
