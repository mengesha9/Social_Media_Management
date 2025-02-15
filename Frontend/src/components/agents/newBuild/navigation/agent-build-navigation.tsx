import { useAgentBuildForm } from "@/context/agent-build-provider"
import AgentBuildProgress from "./agent-build-progress"
import {
  Cog8ToothIcon,
  LinkIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline"
import { SpeakerWaveIcon } from "@heroicons/react/24/outline"
import { cn } from "@/lib/utils"
import { createElement } from "react"

export default function AgentBuildNavigation() {
  const { incompleteFields, setBuildStep, buildStep } = useAgentBuildForm()

  const menuItems = [
    {
      step: 1,
      icon: LinkIcon,
      title: "Connect account",
      description: "Autofill key fields with account",
      missingFields: incompleteFields[0],
    },
    {
      step: 2,
      icon: UserCircleIcon,
      title: "Agent profile",
      description: "Build profile to personalize your agent",
      missingFields: incompleteFields[1],
    },
    {
      step: 3,
      icon: SpeakerWaveIcon,
      title: "Define voice",
      description: "Tell us how you want your agent to interact with users",
      missingFields: incompleteFields[2],
    },
    {
      step: 4,
      icon: Cog8ToothIcon,
      title: "Advanced settings",
      description: "Set preference for performance",
      missingFields: incompleteFields[3],
    },
  ]

  return (
    <div className="flex flex-col bg-gray-50 p-4 gap-5 rounded-lg">
      <AgentBuildProgress />
      <div className="flex flex-col gap-4">
        {menuItems.map((item, index) => (
          <button
            key={item.title}
            className={cn(
              "flex flex-row gap-4 text-left border border-transparent transition-all duration-100 rounded-md -m-2 p-2",
              buildStep === item.step
                ? "opacity-100 border-gray-300 bg-gray-100"
                : "opacity-50 hover:opacity-100"
            )}
            onClick={() => setBuildStep(item.step)}
          >
            <div className="flex flex-col items-center">
              <div
                className={`${item.missingFields > 0 ? "bg-red-50 border-red-300" : "bg-white border-gray-300"} flex border justify-center items-center rounded-md relative p-2 shadow-sm h-fit w-fit`}
              >
                {createElement(item.icon, {
                  className: `${item.missingFields > 0 ? "text-red-500" : "text-gray-500"} w-6 h-6`,
                })}
                {item.missingFields > 0 && (
                  <div className="absolute -right-1 -bottom-1 w-4 h-4 flex items-center justify-center bg-red-500 rounded-full">
                    <span className="text-xs text-white font-semibold">
                      {item.missingFields}
                    </span>
                  </div>
                )}
              </div>
              {/* {index !== menuItems.length - 1 && (
                <div className="w-[2px] min-h-6 h-full bg-gray-200 rounded-full my-2" />
              )} */}
            </div>
            <div className="flex flex-col">
              <div
                className={`${item.missingFields > 0 ? "text-red-700" : "text-gray-800"} text-sm font-medium`}
              >
                {item.title}
              </div>
              <div
                className={`${item.missingFields > 0 ? "text-red-500" : "text-gray-600"} text-sm`}
              >
                {item.description}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
