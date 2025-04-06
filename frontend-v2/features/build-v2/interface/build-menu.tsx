import { cn } from "@/lib/utils"
import React from "react"
import { BuildStep, NavigationItem } from "./build-content"

export default function BuildMenu({
  menuItems,
  currentStep,
  setCurrentStep,
  mode,
}: {
  menuItems: NavigationItem[]
  currentStep: BuildStep
  setCurrentStep: (step: BuildStep) => void
  mode: "build" | "edit"
}) {
  const isBuildMode = mode === "build"
  const isEditMode = mode === "edit"
  const filteredMenuItems = menuItems.filter((item) => {
    if (isBuildMode) {
      return (
        item.step !== "social" &&
        item.step !== "inspiration" &&
        item.step !== "evaluation"
      )
    }

    if (isEditMode) {
      return (
        item.step !== "inspiration" &&
        item.step !== "evaluation" &&
        item.step !== "social"
      )
    }

    return true
  })

  return (
    <div className="col-span-3 bg-gray-50 border border-gray-200 rounded-md flex flex-col gap-3 p-2 shadow-sm h-fit">
      {filteredMenuItems.map((item) => {
        return (
          <BuildMenuItem
            key={item.step}
            icon={item.icon}
            title={item.title}
            description={item.description}
            isActive={currentStep === item.step}
            onClick={() => setCurrentStep(item.step)}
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
}: {
  icon: React.ElementType
  title: string
  description: string
  isActive: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={cn(
        "group flex flex-row border border-transparent gap-3 p-2 rounded-sm transition-all ease-in opacity-80",
        isActive
          ? "border border-gray-200 bg-gray-100 rounded-md opacity-100"
          : "hover:border hover:border-gray-200 hover:bg-gray-100 hover:opacity-100"
      )}
      onClick={onClick}
    >
      <div className="p-2 bg-white border border-gray-200 rounded-md w-fit h-fit shadow-sm group-hover:shadow-none">
        {React.createElement(icon, {
          className: "h-6 w-6 stroke-[1.5] text-gray-900",
        })}
      </div>
      <div className="flex flex-col gap-0 items-start text-start">
        <h4 className="text-sm font-medium text-gray-900">{title}</h4>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
    </button>
  )
}
