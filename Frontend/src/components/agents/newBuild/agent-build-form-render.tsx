import { useAgentBuildForm } from "@/context/agent-build-provider"
import Step1 from "./steps/step1/step-1"
import Step2 from "./steps/step-2"
import Step3 from "./steps/step-3"
import Step4 from "./steps/step-4"
import { Form } from "@/components/ui/form"
import Step5 from "./steps/step-5"
import AgentLoading from "../build/loading-states/agent-loading"

export default function AgentBuildFormRender() {
  const {
    form,
    buildStep,
    onSubmit,
    isLoadingPosts,
    loadingProgress,
    loadingStatus,
  } = useAgentBuildForm()
  if (isLoadingPosts) {
    return (
      <AgentLoading
        loadingProgress={loadingProgress}
        loadingStatus={loadingStatus}
        type="posts"
      />
    )
  }

  if (buildStep === 5) {
    return <Step5 />
  }
  return (
    <Form {...form}>
      <form id="build-form" onSubmit={form.handleSubmit(onSubmit)}>
        {buildStep === 4 ? <Step4 /> : null}
        {buildStep === 3 ? <Step3 /> : null}
        {buildStep === 2 ? <Step2 /> : null}
        {buildStep === 1 ? <Step1 /> : null}
      </form>
    </Form>
  )
}
