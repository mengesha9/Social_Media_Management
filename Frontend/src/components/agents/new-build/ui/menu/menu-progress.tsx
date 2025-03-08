import { Progress } from "@/components/ui/progress"

export default function MenuProgress({
  completed,
  totalSteps,
}: {
  completed?: number
  totalSteps?: number
}) {
  if (!completed || !totalSteps) {
    return null
  }

  return (
    <div className="w-full flex flex-row items-center gap-3">
      <Progress value={(completed / totalSteps) * 100} className="flex-1" />
      <span className="text-xs text-gray-500">
        {Math.round((completed / totalSteps) * 100)}%
      </span>
    </div>
  )
}
