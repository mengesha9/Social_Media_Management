import { NavigationItem } from "../../build-content"

export default function StepHeader({
  currentStepData,
}: {
  currentStepData: NavigationItem
}) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-md font-medium">{currentStepData?.title}</h1>
      <p className="text-sm text-gray-500">{currentStepData?.description}</p>
    </div>
  )
}
