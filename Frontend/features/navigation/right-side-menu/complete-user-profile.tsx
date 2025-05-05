import { Progress } from "@/components/ui/progress"
import { getUserOnboardingInfo } from "@/fetches/user/getUserOnboardingInfo"
import { CheckCircleIcon } from "lucide-react"
import { Suspense } from "react"

const stepConfig = {
  hasCreatedProfile: "Create your profile",
  hasBuiltFirstAgent: "Build your first Agent",
  hasStartedAgent: "Deploy your Agent",
  hasMonitoredAgent: "View analytics for an Agent",
  hasVerifiedEmail: "Verify your email",
}

export default function CompleteUserProfile() {
  return (
    <Suspense fallback={<></>}>
      <CompleteUserProfileInner />
    </Suspense>
  )
}

async function CompleteUserProfileInner() {
  const { data, error } = await getUserOnboardingInfo()

  if (error || !data) {
    return <></>
  }

  const steps = {
    hasCreatedProfile: true,
    hasVerifiedEmail: data.hasVerifiedEmail,
  }

  const completedSteps = Object.values(steps).filter(Boolean)
  const totalSteps = Object.keys(steps).length
  const progress = (completedSteps.length / totalSteps) * 100

  return (
    <div className="bg-card-background animate-fade-in flex flex-col gap-4 rounded-md border p-4">
      <div className="flex flex-col justify-between xl:flex-row xl:items-center">
        <h3 className="text-sm font-medium">Complete Your Profile</h3>
        <p className="text-muted-foreground text-xs">
          {completedSteps.length} / {totalSteps} Completed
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
              <CheckCircleIcon className="text-primary h-4 w-4 lg:h-5 lg:w-5" />
            ) : (
              <div className="h-3.75 w-3.75 rounded-full border-[1.5px] px-[1px] lg:h-4.75 lg:w-4.75" />
            )}
            <p className="text-muted-foreground text-[13px] lg:text-sm">
              {stepConfig[key as keyof typeof stepConfig]}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
