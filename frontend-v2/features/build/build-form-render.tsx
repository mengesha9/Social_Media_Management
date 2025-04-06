"use client"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import BuildStep1 from "./steps/build-step-1"
import BuildFormNav from "./build-form-nav"

export function BuildFormRender() {
  const { step } = useAgentBuild()
  let stepContent = null
  switch (step) {
    case 1:
      stepContent = <BuildStep1 />
      break
    case 2:
      stepContent = <div>Step 2</div>
      break
    case 3:
      stepContent = <div>Step 3</div>
      break
    case 4:
      stepContent = <div>Step 4</div>
      break
    default:
      stepContent = <div>Invalid step, it is: {step}</div>
      break
  }

  // for loading steps
  const stepsWithNav = [1, 2, 3, 4]
  const shouldRenderNav = stepsWithNav.includes(step)

  return (
    <div>
      {shouldRenderNav && <BuildFormNav />}
      {stepContent}
    </div>
  )
}
