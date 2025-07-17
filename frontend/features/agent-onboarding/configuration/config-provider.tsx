"use client"
import {
  configLocalStorageSchema,
  configLoginSchema,
  fullConfigSchema,
} from "@/schemas/onboarding/config-schemas"
import { UserInfoWithOnboarding } from "@/types/user"
import { useRouter, useSearchParams } from "next/navigation"
import { createContext, useContext, useEffect, useState } from "react"
import z from "zod"
import { 
  getConfigData, 
  setConfigData, 
  clearConfigData, 
  PlatformType 
} from "@/utils/local-storage"

const stepMap = {
  login: 0,
  behavior: 1,
  review: 2,
}

const ConfigContext = createContext<{
  user: UserInfoWithOnboarding
  fullConfigState: z.infer<typeof configLocalStorageSchema>
  setFullConfigState: (state: z.infer<typeof configLocalStorageSchema>) => void
  isAnimatingStepChange: boolean
  formStep: number | null
  handleSetFormStep: (step: number) => void
  handleInputChange: (
    value: string | number | object,
    key: keyof z.infer<typeof configLocalStorageSchema> | "login"
  ) => void
  isSubmitting: boolean
  setIsSubmitting: (isSubmitting: boolean) => void
  didValuesLoad: boolean
}>({
  user: {} as UserInfoWithOnboarding,
  fullConfigState: {} as z.infer<typeof configLocalStorageSchema>,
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
  platform = "twitter",
}: {
  user: UserInfoWithOnboarding
  children: React.ReactNode
  platform?: PlatformType
}) {
  const [fullConfigState, setFullConfigState] = useState<
    z.infer<typeof configLocalStorageSchema>
  >({} as z.infer<typeof configLocalStorageSchema>)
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
      const storedData = getConfigData(platform)
      if (storedData) {
        try {
          const parsedData = configLocalStorageSchema.safeParse(storedData)
          if (parsedData.success) {
            setFullConfigState(parsedData.data)
            setDidValuesLoad(true)
          } else {
            console.error(
              `Invalid config-form-data with value ${JSON.stringify(storedData)}:`,
              parsedData.error.issues
            )
            clearConfigData(platform)
            loadFromDb()
          }
        } catch (error) {
          console.error(error)
          clearConfigData(platform)
          loadFromDb()
        }
      } else {
        loadFromDb()
      }
    }
    const loadFromDb = () => {
      setDidValuesLoad(false)

      setFullConfigState({
        quoteBehavior: user.onboarding.quoteBehavior as
          | "auto"
          | "approval"
          | "disabled",
        postBehavior: user.onboarding.postBehavior as
          | "auto"
          | "approval"
          | "disabled",
        likeBehavior: user.onboarding.likeBehavior as
          | "auto"
          | "approval"
          | "disabled",
        repostBehavior: user.onboarding.repostBehavior as
          | "auto"
          | "approval"
          | "disabled",
        replyBehavior: user.onboarding.replyBehavior as
          | "auto"
          | "approval"
          | "disabled",
        quoteFrequency: user.onboarding.quoteFrequency,
        postFrequency: user.onboarding.postFrequency,
        likeFrequency: user.onboarding.likeFrequency,
        replyFrequency: user.onboarding.replyFrequency,
        repostFrequency: user.onboarding.repostFrequency,
        username: user.onboarding.twitterCredentials?.username || "",
        password: user.onboarding.twitterCredentials?.password || "",
        email: user.onboarding.twitterCredentials?.email || "",
      })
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
        router.push(`/dashboard/overview`)
      }
    }, 50)
  }

  const handleInputChange = (
    value: string | number | object,
    key: keyof z.infer<typeof fullConfigSchema> | "login"
  ) => {
    if (key === "login") {
      if (typeof value === "object") {
        const newData = { ...fullConfigState, ...value }
        const validatedUsername = configLoginSchema.shape.username.safeParse(
          newData.username
        )
        const validatedPassword = configLoginSchema.shape.password.safeParse(
          newData.password
        )
        const validatedEmail = configLoginSchema.shape.email.safeParse(
          newData.email
        )
        if (
          !validatedUsername.success ||
          !validatedPassword.success ||
          !validatedEmail.success
        ) {
          console.error(
            `Invalid login data:`,
            validatedUsername.error?.issues,
            validatedPassword.error?.issues,
            validatedEmail.error?.issues
          )
          return
        }

        setConfigData(platform, newData)
        setFullConfigState(newData)
        return
      }
      return
    }

    const fieldSchema = fullConfigSchema.shape[key]
    const validatedData = fieldSchema.safeParse(value)
    if (!validatedData.success) {
      console.error(
        `Invalid ${key} with value ${value}:`,
        validatedData.error.issues
      )
      return
    }
    const newData = { ...fullConfigState, [key]: validatedData.data }
    setConfigData(platform, newData)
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
