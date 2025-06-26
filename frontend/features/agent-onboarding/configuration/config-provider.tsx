"use client"
import { fullConfigSchema } from "@/schemas/onboarding/config-schemas"
import { UserInfoWithOnboarding } from "@/types/user"
import { useRouter, useSearchParams } from "next/navigation"
import { createContext, useContext, useEffect, useState } from "react"
import z from "zod"

const stepMap = {
  login: 0,
  behavior: 1,
  review: 2,
}

const ConfigContext = createContext<{
  user: UserInfoWithOnboarding
  fullConfigState: z.infer<typeof fullConfigSchema>
  setFullConfigState: (state: z.infer<typeof fullConfigSchema>) => void
  isAnimatingStepChange: boolean
  formStep: number | null
  handleSetFormStep: (step: number) => void
  handleInputChange: (
    value: string | [number, number],
    key: keyof z.infer<typeof fullConfigSchema>
  ) => void
  isSubmitting: boolean
  setIsSubmitting: (isSubmitting: boolean) => void
  didValuesLoad: boolean
}>({
  user: {} as UserInfoWithOnboarding,
  fullConfigState: {} as z.infer<typeof fullConfigSchema>,
  setFullConfigState: () => {},
  isAnimatingStepChange: false,
  formStep: null,
  handleSetFormStep: () => {},
  handleInputChange: () => {},
  isSubmitting: false,
  setIsSubmitting: () => {},
  didValuesLoad: false,
})

export default function ConfigProvider({
  user,
  children,
}: {
  user: UserInfoWithOnboarding
  children: React.ReactNode
}) {
  const [fullConfigState, setFullConfigState] = useState<
    z.infer<typeof fullConfigSchema>
  >({} as z.infer<typeof fullConfigSchema>)
  const [didValuesLoad, setDidValuesLoad] = useState(false)
  const [isAnimatingStepChange, setIsAnimatingStepChange] = useState(false)
  const [formStep, setFormStep] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const params = useSearchParams()
  const router = useRouter()
  const step = params?.get("step")

  useEffect(() => {
    const loadValuesFromLocalStorage = () => {
      setDidValuesLoad(false)
      const storedData = localStorage.getItem("config-form-data")
      if (storedData) {
        try {
          const parsedData = fullConfigSchema.safeParse(JSON.parse(storedData))
          if (parsedData.success) {
            setFullConfigState(parsedData.data)
            setDidValuesLoad(true)
          }
        } catch (error) {
          console.error(error)
          localStorage.removeItem("config-form-data")
          loadFromDb()
        }
      } else {
        loadFromDb()
      }
    }
    const loadFromDb = () => {
      setDidValuesLoad(false)

      setFullConfigState({} as z.infer<typeof fullConfigSchema>)
      setDidValuesLoad(true)
    }
    loadValuesFromLocalStorage()
  }, [])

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

  const handleSetFormStep = (step: number) => {
    setIsAnimatingStepChange(true)
    setTimeout(() => {
      setFormStep(step)
      setIsAnimatingStepChange(false)
      const stepName = Object.keys(stepMap).find(
        (key) => stepMap[key as keyof typeof stepMap] === step
      )
      if (stepName) {
        router.push(`/onboarding/configure?step=${stepName}`)
      }
    }, 50)
  }

  const handleInputChange = (
    value: string | [number, number],
    key: keyof z.infer<typeof fullConfigSchema>
  ) => {
    const fieldSchema = fullConfigSchema.shape[key]
    const validatedData = fieldSchema.safeParse(value)
    if (!validatedData.success) {
      console.error(`Invalid ${key}:`, validatedData.error.issues)
      return
    }
    const newData = { ...fullConfigState, [key]: validatedData.data }
    localStorage.setItem("config-form-data", JSON.stringify(newData))
    setFullConfigState(newData)
  }

  return (
    <ConfigContext.Provider
      value={{
        user,
        fullConfigState,
        setFullConfigState,
        isAnimatingStepChange,
        formStep,
        handleSetFormStep,
        handleInputChange,
        isSubmitting,
        setIsSubmitting,
        didValuesLoad,
      }}
    >
      {children}
    </ConfigContext.Provider>
  )
}

export function useConfig() {
  const context = useContext(ConfigContext)
  if (!context) {
    throw new Error("useConfig must be used within a ConfigProvider")
  }
  return context
}
