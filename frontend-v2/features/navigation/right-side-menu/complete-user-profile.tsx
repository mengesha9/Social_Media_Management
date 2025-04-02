import { Progress } from "@/components/ui/progress"
import { getUserOnboardingInfo } from "@/fetches/user/getUserOnboardingInfo"
import { CheckCircleIcon } from "lucide-react"

const stepConfig = {
  hasCreatedProfile: "Create your profile",
  hasBuiltFirstAgent: "Build your first Agent",
  hasStartedAgent: "Deploy your Agent",
  hasMonitoredAgent: "View analytics for an Agent",
}

export default async function CompleteUserProfile() {
  const { data, error } = await getUserOnboardingInfo()

  if (error || !data) {
    return <></>
  }

  if (
    data.hasBuiltFirstAgent &&
    data.hasStartedAgent &&
    data.hasMonitoredAgent
  ) {
    return <></>
  }

  const steps = {
    hasCreatedProfile: true,
    hasBuiltFirstAgent: data.hasBuiltFirstAgent,
    hasStartedAgent: data.hasStartedAgent,
    hasMonitoredAgent: data.hasMonitoredAgent,
  }

  const completedSteps = Object.values(steps).filter(Boolean)
  const progress = (completedSteps.length / 4) * 100

  return (
    <div className="bg-background flex flex-col gap-4 rounded-md border p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Complete Your Profile</h3>
        <p className="text-muted-foreground text-xs">
          {completedSteps.length} / {4} Completed
        </p>
      </div>
      <div className="flex flex-row items-center gap-3">
        <Progress value={progress} />
        <p className="text-muted-foreground text-xs">{progress}%</p>
      </div>
      <ul className="my-1 flex flex-col gap-3">
        {Object.entries(steps).map(([key, value], index) => (
          <li className="flex flex-row items-center gap-2" key={index}>
            {value ? (
              <CheckCircleIcon className="text-primary h-5 w-5" />
            ) : (
              <div className="h-[19px] w-[19px] rounded-full border-[1.5px] px-[1px]" />
            )}
            <p className="text-muted-foreground text-sm">
              {stepConfig[key as keyof typeof stepConfig]}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
