import MenuWrapper from "../ui/menu/menu-wrapper"
import MenuList from "../ui/menu/menu-list"
import { StepNumber } from "@/hooks/agents/enums"

export default function FormMenu({
  step,
  templateId,
}: {
  step: number
  templateId: string
}) {
  if (
    step === StepNumber.SOCIAL ||
    step === StepNumber.SCRAPING ||
    step === StepNumber.GENERATING_CHARACTER ||
    step === StepNumber.GENERATING_POSTS ||
    step === StepNumber.EVALUATION ||
    step === StepNumber.BUILD
  ) {
    return null
  }

  return (
    <MenuWrapper>
      <MenuList step={step} templateId={templateId} />
    </MenuWrapper>
  )
}
