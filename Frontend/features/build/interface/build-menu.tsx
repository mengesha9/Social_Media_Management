import { Progress } from "@/components/ui/progress"
import { FormStep, useAgentBuild } from "@/context/build/agent-build-provider"
import { cn } from "@/utils/ui/utils"
import React from "react"

export default function BuildMenu({
  menuItems,
  currentStep,
  setCurrentStep,
  mode,
}: {
  menuItems: {
    id: number
    step: FormStep
    icon: React.ElementType
    title: string
    description: string
  }[]
  currentStep: number
  setCurrentStep: (step: number) => void
  mode: "build" | "edit"
}) {
  const {
    completionPercentage,
    displayFormError,
    completionProgress,
    evaluationLoading,
  } = useAgentBuild()

  const isBuildMode = mode === "build"
  const isEditMode = mode === "edit"
  const filteredMenuItems = menuItems.filter((item) => {
    if (isBuildMode) {
      return (
        item.step !== "social" &&
        item.step !== "inspiration" &&
        item.step !== "evaluation" &&
        !evaluationLoading
      )
    }

    if (isEditMode) {
      return (
        item.step !== "inspiration" &&
        item.step !== "evaluation" &&
        item.step !== "social" &&
        !evaluationLoading
      )
    }

    return true
  })

  return (
    <div className="col-span-3 flex h-fit flex-col gap-3 rounded-md border border-gray-200 bg-gray-50 p-3 py-2 shadow-sm">
      <div className="mt-2 flex flex-col gap-2">
        <div className="flex flex-row items-center justify-between gap-4">
          <Progress value={completionPercentage() || 0} />
          <p className="text-xs text-gray-700">
            {completionPercentage().toFixed(0)}%
          </p>
        </div>
      </div>
      {filteredMenuItems.map((item, index) => {
        return (
          <BuildMenuItem
            key={index}
            icon={item.icon}
            title={item.title}
            description={item.description}
            isActive={currentStep === item.id}
            onClick={() => setCurrentStep(item.id)}
            formError={displayFormError && !completionProgress[item.step]}
          />
        )
      })}
    </div>
  )
}

function BuildMenuItem({
  icon,
  title,
  description,
  isActive,
  onClick,
  formError,
}: {
  icon: React.ElementType
  title: string
  description: string
  isActive: boolean
  onClick: () => void
  formError: boolean
}) {
  return (
    <button
      type="button"
      className={cn(
        "group flex flex-row gap-3 rounded-sm border border-transparent p-2 opacity-80 transition-all ease-in",
        isActive
          ? "rounded-md border border-gray-200 bg-gray-100 opacity-100"
          : "hover:border hover:border-gray-200 hover:bg-gray-100 hover:opacity-100"
      )}
      onClick={onClick}
    >
      <div
        className={cn(
          "relative h-fit w-fit rounded-md border border-gray-200 bg-white p-2 shadow-sm group-hover:shadow-none",
          formError && "border-red-600"
        )}
      >
        {React.createElement(icon, {
          className: "h-6 w-6 stroke-[1.5] text-gray-900",
        })}
        {formError && (
          <div className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-red-600" />
        )}
      </div>
      <div className="flex flex-col items-start gap-0 text-start">
        <h4 className="text-sm font-medium text-gray-900">{title}</h4>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
    </button>
  )
}
