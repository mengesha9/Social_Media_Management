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
    step: string
    icon: React.ElementType
    title: string
    description: string
  }[]
  currentStep: number
  setCurrentStep: (step: number) => void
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
    <div className="col-span-3 flex h-fit flex-col gap-3 rounded-md border border-gray-200 bg-gray-50 p-2 shadow-sm">
      {filteredMenuItems.map((item, index) => {
        return (
          <BuildMenuItem
            key={index}
            icon={item.icon}
            title={item.title}
            description={item.description}
            isActive={currentStep === item.id}
            onClick={() => setCurrentStep(item.id)}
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
        "group flex flex-row gap-3 rounded-sm border border-transparent p-2 opacity-80 transition-all ease-in",
        isActive
          ? "rounded-md border border-gray-200 bg-gray-100 opacity-100"
          : "hover:border hover:border-gray-200 hover:bg-gray-100 hover:opacity-100"
      )}
      onClick={onClick}
    >
      <div className="h-fit w-fit rounded-md border border-gray-200 bg-white p-2 shadow-sm group-hover:shadow-none">
        {React.createElement(icon, {
          className: "h-6 w-6 stroke-[1.5] text-gray-900",
        })}
      </div>
      <div className="flex flex-col items-start gap-0 text-start">
        <h4 className="text-sm font-medium text-gray-900">{title}</h4>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
    </button>
  )
}
