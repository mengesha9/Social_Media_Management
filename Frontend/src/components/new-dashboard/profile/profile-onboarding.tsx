import { ProfileCompletion, profileSteps } from "@/new-src/actions/types/auth"
import { CheckCircleIcon } from "lucide-react"
import { Progress } from "../ui/progress"

const stepConfig: Record<profileSteps, string> = {
  profileCompleted: "Complete Your Profile",
  buildCompleted: "Build Your AI Agent",
  agentDeployed: "Deploy Your AI Agent",
  viewedAnalytics: "View Analytics",
}

export default function ProfileOnboarding({
  profileCompletion,
}: {
  profileCompletion: ProfileCompletion
}) {
  const completedSteps = Object.values(profileCompletion).filter(Boolean)
  const totalSteps = Object.keys(profileCompletion).length
  const progress = (completedSteps.length / totalSteps) * 100

  return (
    <div className="bg-white rounded-md p-4 border border-gray-200 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Complete Your Profile</h3>
        <p className="text-xs text-gray-500">
          {completedSteps.length} / {totalSteps} Completed
        </p>
      </div>
      <div className="flex flex-row gap-3 items-center">
        <Progress value={progress} />
        <p className="text-xs text-gray-500">{progress}%</p>
      </div>
      <ul className="flex flex-col gap-3 my-1">
        {Object.entries(profileCompletion).map(([key, value], index) => (
          <li className="flex flex-row gap-2 items-center" key={index}>
            {value ? (
              <CheckCircleIcon className="w-5 h-5 text-purple-500" />
            ) : (
              <div className="px-[1px] w-[19px] h-[19px] rounded-full border-[1.5px] border-gray-200" />
            )}
            <p className="text-sm text-gray-500">
              {stepConfig[key as profileSteps]}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
