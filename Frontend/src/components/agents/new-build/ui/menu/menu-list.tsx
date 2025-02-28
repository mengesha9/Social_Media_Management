import { StepNumber } from "@/hooks/agents/enums"
import MenuItem from "./menu-item"

const menuItems = [
  {
    step: StepNumber.PROFILE,
    icon: "link",
    title: "Agent profile",
    description: "Build profile to personalize your agent",
  },
  {
    step: StepNumber.VOICE,
    icon: "user-circle",
    title: "Define voice",
    description: "Tell us how you want your agent to interact with users",
  },
  {
    step: StepNumber.ADVANCED,
    icon: "cog-8-tooth",
    title: "Advanced settings",
    description: "Set preference for performance",
  },
]

export default function MenuList({
  step,
  templateId,
}: {
  step: number
  templateId: string
}) {
  return (
    <div className="flex flex-col gap-2">
      {menuItems.map((item, index) => (
        <MenuItem
          key={index}
          {...item}
          isActive={item.step === step}
          templateId={templateId}
        />
      ))}
    </div>
  )
}
