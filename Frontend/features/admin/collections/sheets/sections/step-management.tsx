"use client"

import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ChevronDownIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DropdownMenu } from "@/components/ui/dropdown-menu"
import { useEffect, useState } from "react"

interface StepManagementProps {
  label: string
  activeStep: number
  options: StepOption[]
  onUpdate: (step: number) => void
  isUpdating: boolean
}

interface StepOption {
  label: string
  value: string | number
}

export default function StepManagement({
  label,
  activeStep,
  options,
  onUpdate,
  isUpdating,
}: StepManagementProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedStep, setSelectedStepLocal] = useState(activeStep)

  const getStepLabel = (step: number) => {
    return options.find((option) => option.value === step)?.label
  }

  useEffect(() => {
    setSelectedStepLocal(activeStep)
  }, [activeStep])

  const handleUpdateSelectedStep = (newStep: number) => {
    setSelectedStepLocal(newStep)
  }

  const handleUpdateStep = () => {
    onUpdate(selectedStep)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h4 className="text-sm font-medium text-gray-900">{label}</h4>
      </div>
      <div className="flex items-center gap-2">
        <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="flex flex-1 items-center justify-between gap-2 px-3 shadow-xs"
            >
              <p className="text-sm font-medium">
                {getStepLabel(selectedStep)}
              </p>
              <ChevronDownIcon className="h-4 w-4 text-gray-700" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            {options.map((option) => (
              <DropdownMenuItem
                key={option.value}
                onClick={() => {
                  handleUpdateSelectedStep(Number(option.value))
                  setIsOpen(false)
                }}
              >
                <p>{option.label}</p>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="outline"
          className="w-24"
          onClick={handleUpdateStep}
          disabled={isUpdating || selectedStep === activeStep}
        >
          <p>{isUpdating ? "Updating..." : "Update"}</p>
        </Button>
      </div>
    </div>
  )
}
