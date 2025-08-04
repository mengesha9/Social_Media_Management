"use client"

import { Progress } from "@/components/ui/progress"
import { useResearch } from "./research-provider"
import z from "zod"
import { researchLocalStorageSchema } from "@/schemas/onboarding/research-schemas"
import {
  ChevronRightIcon,
  HelpCircle,
  TargetIcon,
  UserIcon,
} from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Separator } from "@/components/ui/separator"
import React from "react"

// base ones are part of progress always, the rest are conditional
const baseTargetFields_TEXT = [
  "name",
  "shortDescription",
  "serviceDescription",
  "location",
  "industry",
  "audienceTarget",
  "personalOrBrand",
]

const conditionalTargetFields = ["personalOrBrand", "overallGoals"]

const baseTargetFields_ARRAY = [
  "overallGoals",
  "phrases",
  "websites",
  "otherTwitterAccounts",
]

const TOTAL_FIELDS =
  baseTargetFields_TEXT.length + baseTargetFields_ARRAY.length

const getProgressPercentage = (
  formData: z.infer<typeof researchLocalStorageSchema>
) => {
  const filledFields = baseTargetFields_TEXT.filter(
    (field) =>
      formData[field as keyof z.infer<typeof researchLocalStorageSchema>]
  )
  const filledConditionalFields = conditionalTargetFields.reduce(
    (acc, field) => {
      const fieldValue =
        formData[field as keyof z.infer<typeof researchLocalStorageSchema>]
      if (fieldValue !== "" && fieldValue !== null) {
        acc[field] = fieldValue
      }
      return acc
    },
    {} as Record<string, any>
  )
  const filledArrayFields = baseTargetFields_ARRAY.filter((field) => {
    const fieldValue =
      formData[field as keyof z.infer<typeof researchLocalStorageSchema>]
    return Array.isArray(fieldValue) && fieldValue.length > 0
  })

  let conditionalFilledCount = 0
  let conditionalOptionCount = 0
  if (filledConditionalFields.personalOrBrand === "personal") {
    conditionalOptionCount += 1
    if (formData.background) {
      conditionalFilledCount += 1
    }
  }
  if (filledConditionalFields.overallGoals.includes("brand awareness")) {
    conditionalOptionCount += 1
    if (formData.brandAwarenessFeatures) {
      conditionalFilledCount += 1
    }
  }
  if (filledConditionalFields.overallGoals.includes("sales")) {
    conditionalOptionCount += 2
    if (formData.productDescription) {
      conditionalFilledCount += 1
    }
    if (formData.productValueProposition) {
      conditionalFilledCount += 1
    }
  }
  if (filledConditionalFields.overallGoals.includes("funnel")) {
    conditionalOptionCount += 1
    if (formData.targetFunnel) {
      conditionalFilledCount += 1
    }
  }
  if (filledConditionalFields.overallGoals.includes("account growth")) {
    conditionalOptionCount += 1
    if (formData.accountGrowthGoals) {
      conditionalFilledCount += 1
    }
  }

  return (
    ((filledFields.length + filledArrayFields.length + conditionalFilledCount) /
      (TOTAL_FIELDS + conditionalOptionCount)) *
    100
  )
}

const requiredFieldsLabelMap = (
  formData: z.infer<typeof researchLocalStorageSchema>
) => ({
  personalOrBrand: (
    <span
      className={`text-muted-foreground flex items-center gap-0 py-0.5 text-sm`}
    >
      <UserIcon className="size-4" />
      <ChevronRightIcon className="size-4" />
      Company or Personal
    </span>
  ),
  name: (
    <span
      className={`text-muted-foreground flex items-center gap-0 py-0.5 text-sm`}
    >
      <UserIcon className="size-4" />
      <ChevronRightIcon className="size-4" />
      Name
    </span>
  ),
  overallGoals: (
    <span
      className={`text-muted-foreground flex items-center gap-0 py-0.5 text-sm`}
    >
      <TargetIcon className="size-4" />
      <ChevronRightIcon className="size-4" />
      Overall Goals
    </span>
  ),
  shortDescription: (
    <span
      className={`text-muted-foreground flex items-center gap-0 py-0.5 text-sm`}
    >
      <UserIcon className="size-4" />
      <ChevronRightIcon className="size-4" />
      {formData.personalOrBrand === "personal" ? "In 1-3 sentences, what do you do?" : "What does your business do?"}
    </span>
  ),
  background: (
    <span
      className={`text-muted-foreground flex items-center gap-0 py-0.5 text-sm`}
    >
      <UserIcon className="size-4" />
      <ChevronRightIcon className="size-4" />
      Briefly, what is your background?
    </span>
  ),
})

export default function ResearchFormProgress() {
  const { fullFormData, isReviewAvailable, requiredFields } = useResearch()

  const progressPercentage = getProgressPercentage(fullFormData)

  const getMissingRequiredFields = (
    formData: z.infer<typeof researchLocalStorageSchema>
  ) => {
    let filteredRequiredFields = [...requiredFields]
    
    if (formData.personalOrBrand === "brand") {
      filteredRequiredFields = filteredRequiredFields.filter(field => field !== "background")
    }

    const missingFields = filteredRequiredFields.filter(
      (field) =>
        !formData[field as keyof z.infer<typeof researchLocalStorageSchema>] ||
        (field === "overallGoals" && formData.overallGoals.length === 0)
    )

    if (missingFields.length > 0) {
      return (
        <div className="text-muted-foreground flex flex-col opacity-0 transition-opacity duration-250 lg:-mt-4 [.group:has(*[data-target-hover='true']:hover)_&]:opacity-100">
          <p className="text-sm font-medium">Missing fields:</p>
          <Separator className="my-1" />
          {missingFields.map((field) => (
            <React.Fragment key={field}>
              {
                requiredFieldsLabelMap(formData)[
                  field as keyof ReturnType<typeof requiredFieldsLabelMap>
                ]
              }
            </React.Fragment>
          ))}
        </div>
      )
    }
    return <></>
  }

  return (
    <>
      {!isReviewAvailable && getMissingRequiredFields(fullFormData)}
      <div className="mt-auto flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground flex items-center gap-1">
            <h3 className="text-sm font-medium">Completion</h3>
            <Tooltip>
              <TooltipTrigger>
                <HelpCircle className="size-4" />
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  Not all fields are required, but the more information you add, the more accurate
                  your Persona will be.
                </p>
              </TooltipContent>
            </Tooltip>
          </span>
          <span className="text-muted-foreground text-xs">
            {progressPercentage.toFixed(0)}%
          </span>
        </div>
        <Progress value={progressPercentage} />
      </div>
    </>
  )
}
