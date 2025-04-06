"use client"
import { fullAgentBuildSchema } from "@/schemas/build/build-schemas"
import { useState } from "react"
import { z } from "zod"
import BuildFormNav from "./build-form-nav"
import BuildStep1 from "./steps/build-step-1"
import BuildStep2 from "./steps/build-step-2"
import BuildStep3 from "./steps/build-step-3"
import BuildStep4 from "./steps/build-step-4"
import BuildStep5 from "./steps/build-step-5"

export function BuildFormRender() {
  const [step, setStep] = useState<number>(1)
  const [formData, setFormData] = useState<z.infer<
    typeof fullAgentBuildSchema
  > | null>({
    username: "test",
    email: "test@test.com",
    password: "test",
    shouldScrape: false,
    linkedin: "test",
    website: "test",
    name: "test",
    bio: ["test"],
    adjectives: ["test"],
    postExamples: ["test"],
    messageExamples: [{ user: "test", content: { text: "test" } }],
    knowledge: ["test"],
    lore: ["test"],
    topics: ["test"],
    generalStyle: ["test"],
    chatStyle: ["test"],
    postStyle: ["test"],
    modelProvider: "openai",
    postRate: {
      min: 1,
      max: 10,
    },
  })

  const handleComplete = (
    data: Partial<z.infer<typeof fullAgentBuildSchema>>
  ) => {
    console.log("formData: ", data)
  }

  const handleNextStep = (
    newFormData: Partial<z.infer<typeof fullAgentBuildSchema>>
  ) => {
    setStep(step + 1)
    setFormData({ ...formData, ...newFormData } as z.infer<
      typeof fullAgentBuildSchema
    >)
  }

  const handlePreviousStep = () => {
    setStep(step - 1)
  }

  let stepContent = null
  switch (step) {
    case 1:
      stepContent = (
        <BuildStep1
          handleNextStep={handleNextStep}
          formData={formData as z.infer<typeof fullAgentBuildSchema>}
        />
      )
      break
    case 2:
      stepContent = (
        <BuildStep2
          handleNextStep={handleNextStep}
          handlePreviousStep={handlePreviousStep}
          formData={formData as z.infer<typeof fullAgentBuildSchema>}
        />
      )
      break
    case 3:
      stepContent = (
        <BuildStep3
          handleNextStep={handleNextStep}
          handlePreviousStep={handlePreviousStep}
          formData={formData as z.infer<typeof fullAgentBuildSchema>}
        />
      )
      break
    case 4:
      stepContent = (
        <BuildStep4
          handleNextStep={handleNextStep}
          handlePreviousStep={handlePreviousStep}
          formData={formData as z.infer<typeof fullAgentBuildSchema>}
        />
      )
      break
    case 5:
      stepContent = (
        <BuildStep5
          onComplete={handleComplete}
          handlePreviousStep={handlePreviousStep}
          formData={formData as z.infer<typeof fullAgentBuildSchema>}
        />
      )
      break
    default:
      stepContent = <div>Invalid step, it is: {step}</div>
      break
  }

  // for loading steps
  const stepsWithNav = [1, 2, 3, 4, 5]
  const shouldRenderNav = stepsWithNav.includes(step)

  return (
    <div className="mx-auto mt-32 grid w-full max-w-screen-xl grid-cols-12 gap-4 pb-12">
      {shouldRenderNav && (
        <div className="col-span-2 md:col-span-2">
          <BuildFormNav
            steps={stepsWithNav}
            currentStep={step}
            setCurrentStep={setStep}
          />
        </div>
      )}
      <div className="col-span-10 md:col-span-10">{stepContent}</div>
    </div>
  )
}
