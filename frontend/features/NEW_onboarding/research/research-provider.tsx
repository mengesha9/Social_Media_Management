"use client"

import {
  researchFullSchema,
  researchLocalStorageSchema,
} from "@/schemas/onboarding/research-schemas"
import { UserInfoWithOnboarding } from "@/types/user"
import { useRouter, useSearchParams } from "next/navigation"
import { createContext, useContext, useEffect, useState } from "react"
import z from "zod"

// i hate to DJ-esque this is
const stepMap = {
  basics: 0,
  goals: 1,
  "voice-tone": 2,
  references: 3,
  review: 4,
}

const requiredFields = [
  "personalOrBrand",
  "name",
  "overallGoals",
  "typicalPostLength",
]

const baseDefaultValues: z.infer<typeof researchLocalStorageSchema> = {
  userId: "",
  personalOrBrand: "",
  name: "",
  shortDescription: "",
  background: "",
  serviceDescription: "",
  location: "",
  industry: "",
  overallGoals: [] as string[],
  audienceTarget: "",
  targetFunnel: "",
  productDescription: "",
  productValueProposition: "",
  promotionalMessage: "",
  accountGrowthGoals: "",
  brandAwarenessFeatures: "",
  additionalGoals: "",
  phrases: [] as string[],
  humorScale: 50,
  sarcasmScale: 50,
  imaginationScale: 50,
  optimismScale: 50,
  empathyScale: 50,
  humilityScale: 50,
  languageFormalityScale: 50,
  languageConcisionScale: 50,
  languageComplexityScale: 50,
  languageEmojiScale: 50,
  typicalPostLength: "",
  additionalVoiceInfo: "",
  mainTwitterAccount: "",
  otherTwitterAccounts: [] as string[],
  websites: [] as string[],
  additionalReferencesInfo: "",
}

const ResearchContext = createContext({
  didValuesLoad: false,
  fullFormData: baseDefaultValues,
  handleInputChange: (
    data: string | string[] | number,
    name: keyof z.infer<typeof researchLocalStorageSchema>
  ) => {},
  setFullFormData: (data: z.infer<typeof researchLocalStorageSchema>) => {},
  formStep: null as number | null,
  handleSetFormStep: (step: number) => {},
  isAnimatingStepChange: false,
  setIsAnimatingStepChange: (isAnimating: boolean) => {},
  isPersonal: false,
  isReviewAvailable: false,
})

export function ResearchProvider({
  children,
  user,
}: {
  children: React.ReactNode
  user: UserInfoWithOnboarding
}) {
  const [fullFormData, setFullFormData] =
    useState<z.infer<typeof researchLocalStorageSchema>>(baseDefaultValues)
  const [formStep, setFormStep] = useState<number | null>(null)
  const [isAnimatingStepChange, setIsAnimatingStepChange] = useState(false)
  const [didValuesLoad, setDidValuesLoad] = useState(false)
  const [isReviewAvailable, setIsReviewAvailable] = useState(false)
  const params = useSearchParams()
  const router = useRouter()
  const step = params?.get("step")

  useEffect(() => {
    if (step) {
      const goToStep = stepMap[step as keyof typeof stepMap]

      if (goToStep !== undefined) {
        setFormStep(goToStep)
      } else {
        if (formStep === null) {
          setFormStep(0)
        }
      }
    } else {
      setFormStep(0)
    }
  }, [step])

  // load data from local storage if it exists and is valid, otherwise use the default values from user.onboarding
  useEffect(() => {
    const loadValuesFromLocalStorage = () => {
      const storedData = localStorage.getItem("research-form-data")
      if (storedData) {
        try {
          const parsedData = JSON.parse(storedData)
          const validatedData = researchLocalStorageSchema.safeParse(parsedData)
          if (validatedData.success) {
            if (
              !validatedData.data.userId ||
              validatedData.data.userId === ""
            ) {
              loadValuesFromUserOnboarding()
              return
            }
            if (validatedData.data.userId !== user.id) {
              loadValuesFromUserOnboarding()
              return
            }

            setFullFormData({
              ...validatedData.data,
              userId: user.id,
            })
            checkIfReviewAvailable({ ...validatedData.data })
          } else {
            loadValuesFromUserOnboarding()
          }
        } catch (error) {
          loadValuesFromUserOnboarding()
        }
      } else {
        loadValuesFromUserOnboarding()
      }
    }

    const loadValuesFromUserOnboarding = () => {
      // no local storage, so we use the users onboarding data
      //   TODO: broken atm, we will fix, just rename db when form is done
      //   setFullFormData(user.onboarding as unknown as z.infer<typeof researchFullSchema>)

      setFullFormData({
        ...baseDefaultValues,
        userId: user.id,
      })
      checkIfReviewAvailable({
        ...baseDefaultValues,
        userId: user.id,
      })
    }

    const checkIfReviewAvailable = (
      data: z.infer<typeof researchLocalStorageSchema>
    ) => {
      const parsedFullSchema = researchFullSchema.safeParse(data)
      if (parsedFullSchema.success) {
        setIsReviewAvailable(true)
      } else {
        setIsReviewAvailable(false)
      }
      setDidValuesLoad(true)
    }

    loadValuesFromLocalStorage()
  }, [])

  const handleSetFormStep = (step: number) => {
    setIsAnimatingStepChange(true)
    setTimeout(() => {
      setFormStep(step)
      setIsAnimatingStepChange(false)
      const stepName = Object.keys(stepMap).find(
        (key) => stepMap[key as keyof typeof stepMap] === step
      )
      if (stepName) {
        router.push(`/onboarding/research?step=${stepName}`)
      }
    }, 50)
  }

  const handleInputChange = (
    data: string | string[] | number,
    name: keyof z.infer<typeof researchLocalStorageSchema>
  ) => {
    try {
      const fieldSchema = researchLocalStorageSchema.shape[name]
      const validatedData = fieldSchema.safeParse(data)
      if (!validatedData.success) {
        console.error(`Invalid ${name}:`, validatedData.error.issues)
        return
      }
      const newData = { ...fullFormData, [name]: validatedData.data }

      localStorage.setItem("research-form-data", JSON.stringify(newData))
      const missingFields = requiredFields.filter(
        (field) =>
          !newData[field as keyof z.infer<typeof researchLocalStorageSchema>] ||
          (field === "overallGoals" && newData.overallGoals.length === 0)
      )
      setIsReviewAvailable(missingFields.length === 0)
      setFullFormData(newData)
    } catch (error) {
      console.error(`Error setting ${name}:`, error)
    }
  }

  const isPersonal = fullFormData.personalOrBrand === "personal"

  return (
    <ResearchContext.Provider
      value={{
        isPersonal,
        didValuesLoad,
        fullFormData,
        handleInputChange,
        setFullFormData,
        formStep,
        handleSetFormStep,
        isAnimatingStepChange,
        setIsAnimatingStepChange,
        isReviewAvailable,
      }}
    >
      {children}
    </ResearchContext.Provider>
  )
}

export function useResearch() {
  const context = useContext(ResearchContext)
  if (!context) {
    throw new Error("useResearch must be used within a ResearchProvider")
  }
  return context
}
