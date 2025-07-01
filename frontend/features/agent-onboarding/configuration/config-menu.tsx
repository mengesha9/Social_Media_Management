"use client"
import React from "react"
import { CheckCircle2Icon, KeyRoundIcon, Settings2Icon } from "lucide-react"
import { useConfig } from "./config-provider"

export default function ConfigMenu({
  setIsDrawerOpen,
}: {
  setIsDrawerOpen: (isOpen: boolean) => void
}) {
  const { formStep, handleSetFormStep, isSubmitting, didValuesLoad } =
    useConfig()

  return (
    <nav className={`${isSubmitting ? "pointer-events-none opacity-50" : ""}`}>
      <ul
        className={`flex flex-col gap-2 transition-opacity duration-100 ${didValuesLoad ? "" : "pointer-events-none opacity-50"}`}
      >
        <FormMenuItem
          isActive={isSubmitting ? false : formStep === 0}
          onClick={() => {
            handleSetFormStep(0)
            setIsDrawerOpen(false)
          }}
          label="Login"
          description="Login to your Twitter account."
          icon={<KeyRoundIcon className="size-5 lg:size-6" />}
        />
        <FormMenuItem
          isActive={isSubmitting ? false : formStep === 1}
          onClick={() => {
            handleSetFormStep(1)
            setIsDrawerOpen(false)
          }}
          label="Behavior"
          description="Set the behavior limits of your Persona."
          icon={<Settings2Icon className="size-5 lg:size-6" />}
        />
        <FormMenuItem
          isActive={isSubmitting ? false : formStep === 2}
          onClick={() => {
            handleSetFormStep(2)
            setIsDrawerOpen(false)
          }}
          label="Review"
          description="Review your Persona's configuration."
          icon={<CheckCircle2Icon className="size-5 lg:size-6" />}
        />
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
}: {
  onClick: () => void
  label: string
  description: string
  icon: React.ReactNode
  isActive: boolean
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
