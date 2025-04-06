import { Button, buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { NavigationItem } from "../build-content"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepEvaluation({
  mode,
  generatedPosts,
  currentStepData,
  deployAgent,
  deployStatus,
}: {
  mode: "build" | "edit"
  generatedPosts: string[]
  currentStepData: NavigationItem
  deployAgent: () => void
  deployStatus: "idle" | "deploying" | "done"
}) {
  console.log("generatedPosts", generatedPosts)

  const onDeploy = () => {
    deployAgent()
  }

  if (deployStatus === "deploying") {
    return (
      <div className="flex flex-col gap-4">
        <div>Deploying...</div>
        <Button size="sm" onClick={onDeploy} disabled={true} className="w-fit">
          Return to Dashboard
        </Button>
      </div>
    )
  }

  if (deployStatus === "done") {
    return (
      <div className="flex flex-col gap-4">
        <div>Deployed</div>
        <Link
          href="/dashboard/agents"
          className={cn(
            buttonVariants({ variant: "primary", size: "sm" }),
            "w-fit"
          )}
        >
          Return to Dashboard
        </Link>
      </div>
    )
  }

  return (
    <StepWrapper>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={currentStepData} />
      </StepWrapperInner>
      <div className="flex flex-row justify-end">
        <Button size="sm" onClick={onDeploy}>
          {mode === "build" ? "Deploy Agent" : "Redeploy Agent"}
        </Button>
      </div>
    </StepWrapper>
  )
}
