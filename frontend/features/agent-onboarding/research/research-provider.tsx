"use client"

import {
  researchFullSchema,
  researchLocalStorageSchema,
} from "@/schemas/onboarding/research-schemas"
import { UserInfoWithOnboarding } from "@/types/user"
import { useRouter, useSearchParams } from "next/navigation"
import { createContext, useContext, useEffect, useState } from "react"
import z from "zod"
import validateFiles from "@/mutations/onboarding/validateFiles"
import { toast } from "@/utils/toast"
import {
  getResearchData,
  setResearchData,
  clearResearchData,
  PlatformType,
} from "@/utils/local-storage"

// i hate to DJ-esque this is
const stepMap = {
  basics: 0,
  goals: 1,
  "voice-tone": 2,
  references: 3,
  review: 4,
}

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
  typicalPostLength: [15, 50],
  typicalReplyLength: [15, 50],
  additionalVoiceInfo: "",
  mainTwitterAccount: "",
  otherTwitterAccounts: [] as string[],
  websites: [] as string[],
  linkedinUrl: "",
  additionalReferencesInfo: "",
  referenceFiles: [] as {
    name: string
    path: string
    size: number
  }[],
}

const formObjectFromOnboardingData = (onboarding: UserInfoWithOnboarding["onboarding"]) => {
  const obj: z.infer<typeof researchLocalStorageSchema> = {
    userId: onboarding?.userId || "",
    personalOrBrand: onboarding?.personalOrBrand || "",
    name: onboarding?.name || "",
    shortDescription: onboarding?.shortDescription || "",
    background: onboarding?.background || "",
    serviceDescription: onboarding?.serviceDescription || "",
    location: onboarding?.location || "",
    industry: onboarding?.industry || "",
    overallGoals: onboarding?.overallGoals || [],
    audienceTarget: onboarding?.audienceTarget || "",
    targetFunnel: onboarding?.targetFunnel || "",
    productDescription: onboarding?.productDescription || "",
    productValueProposition: onboarding?.productValueProposition || "",
    accountGrowthGoals: onboarding?.accountGrowthGoals || "",
    brandAwarenessFeatures: onboarding?.brandAwarenessFeatures || "",
    additionalGoals: onboarding?.additionalGoals || "",
    phrases: onboarding?.phrases || [],
    humorScale: onboarding?.humorScale || 50,
    sarcasmScale: onboarding?.sarcasmScale || 50,
    imaginationScale: onboarding?.imaginationScale || 50,
    optimismScale: onboarding?.optimismScale || 50,
    empathyScale: onboarding?.empathyScale || 50,
    humilityScale: onboarding?.humilityScale || 50,
    languageFormalityScale: onboarding?.languageFormalityScale || 50,
    languageConcisionScale: onboarding?.languageConcisionScale || 50,
    languageComplexityScale: onboarding?.languageComplexityScale || 50,
    languageEmojiScale: onboarding?.languageEmojiScale || 50,
    typicalPostLength: onboarding?.typicalPostLength || [15, 50],
    typicalReplyLength: onboarding?.typicalReplyLength || [15, 50],
    additionalVoiceInfo: onboarding?.additionalVoiceInfo || "",
    mainTwitterAccount: onboarding?.mainTwitterAccount || "",
    otherTwitterAccounts: onboarding?.otherTwitterAccounts || [],
    websites: onboarding?.websites || [],
    linkedinUrl: onboarding?.linkedinUrl || "",
    additionalReferencesInfo: onboarding?.additionalReferencesInfo || "",
    referenceFiles: onboarding?.referenceFiles || [],
  }
  return obj
}

const ResearchContext = createContext({
  didValuesLoad: false,
  fullFormData: baseDefaultValues,
  user: null as UserInfoWithOnboarding | null,
  platform: "twitter" as "twitter" | "linkedin",
  handleInputChange: (
    data:
      | string
      | string[]
      | number
      | number[]
      | {
          name: string
          path: string
          size: number
        }[],
    name: keyof z.infer<typeof researchLocalStorageSchema>,
  ) => {},
  setFullFormData: (data: z.infer<typeof researchLocalStorageSchema>) => {},
  formStep: null as number | null,
  handleSetFormStep: (step: number) => {},
  isAnimatingStepChange: false,
  setIsAnimatingStepChange: (isAnimating: boolean) => {},
  isPersonal: false,
  isReviewAvailable: false,
  uploadingFiles: [] as string[],
  handleUploadFileToSupabase: (files: File[]) => {},
  requiredFields: [] as string[],
  touchedFields: new Set<string>(),
  markFieldAsTouched: (fieldName: string) => {},
  shouldHighlightField: (fieldName: string) => false as boolean,
})

export function ResearchProvider({
  children,
  user,
  platform = "twitter",
}: {
  children: React.ReactNode
  user: UserInfoWithOnboarding
  platform?: "twitter" | "linkedin"
}) {
  // Platform-specific default values
  const platformDefaults = {
    typicalPostLength: platform === "linkedin" ? [150, 300] : [15, 50],
    typicalReplyLength: platform === "linkedin" ? [50, 100] : [15, 50],
  }
  const [fullFormData, setFullFormData] =
    useState<z.infer<typeof researchLocalStorageSchema>>(baseDefaultValues)
  const [formStep, setFormStep] = useState<number | null>(null)
  const [isAnimatingStepChange, setIsAnimatingStepChange] = useState(false)
  const [didValuesLoad, setDidValuesLoad] = useState(false)
  const [isReviewAvailable, setIsReviewAvailable] = useState(false)
  const [uploadingFiles, setUploadingFiles] = useState<string[]>([])
  const [touchedFields, setTouchedFields] = useState<Set<string>>(new Set())
  const params = useSearchParams()
  const router = useRouter()
  const step = params?.get("step")

  const requiredFields = [
    "personalOrBrand",
    "name",
    "shortDescription",
    "background",
    "overallGoals",
  ]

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

      const storedData = getResearchData(platform)
      if (storedData) {
        try {
          const validatedData = researchLocalStorageSchema.safeParse(storedData)
          if (validatedData.success) {
            if (!validatedData.data.userId || validatedData.data.userId === "") {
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
      const defVals = formObjectFromOnboardingData(user.onboarding)

      setFullFormData({
        ...defVals,
        userId: user.id,
        ...platformDefaults,
      })
      checkIfReviewAvailable({
        ...defVals,
        userId: user.id,
        ...platformDefaults,
      })
    }

    const checkIfReviewAvailable = (data: z.infer<typeof researchLocalStorageSchema>) => {
      let filteredRequiredFields = [...requiredFields]

      if (data.personalOrBrand === "brand") {
        filteredRequiredFields = filteredRequiredFields.filter((field) => field !== "background")
      }

      const missingFields = filteredRequiredFields.filter(
        (field) =>
          !data[field as keyof z.infer<typeof researchLocalStorageSchema>] ||
          (field === "overallGoals" && data.overallGoals.length === 0),
      )

      setIsReviewAvailable(missingFields.length === 0)
      setDidValuesLoad(true)
    }

    loadValuesFromLocalStorage()
  }, [platform])

  const handleSetFormStep = (step: number) => {
    setIsAnimatingStepChange(true)
    setTimeout(() => {
      setFormStep(step)
      setIsAnimatingStepChange(false)
      const stepName = Object.keys(stepMap).find(
        (key) => stepMap[key as keyof typeof stepMap] === step,
      )
    }, 50)
  }

  const handleInputChange = (
    data:
      | string
      | string[]
      | number
      | number[]
      | {
          name: string
          path: string
          size: number
        }[],
    name: keyof z.infer<typeof researchLocalStorageSchema>,
  ) => {
    try {
      console.log("handleInputChange", name, data)
      const fieldSchema = researchLocalStorageSchema.shape[name]
      const validatedData = fieldSchema.safeParse(data)
      if (!validatedData.success) {
        console.error(`Invalid ${name}:`, validatedData.error.issues)
        return
      }

      const newData = { ...fullFormData, [name]: validatedData.data }

      setResearchData(platform, newData)

      let filteredRequiredFields = [...requiredFields]

      if (newData.personalOrBrand === "brand") {
        filteredRequiredFields = filteredRequiredFields.filter((field) => field !== "background")
      }

      const missingFields = filteredRequiredFields.filter(
        (field) =>
          !newData[field as keyof z.infer<typeof researchLocalStorageSchema>] ||
          (field === "overallGoals" && newData.overallGoals.length === 0),
      )
      setIsReviewAvailable(missingFields.length === 0)
      setFullFormData(newData)
    } catch (error) {
      console.error(`Error setting ${name}:`, error)
    }
  }

  const handleUploadFileToSupabase = async (files: File[]) => {
    setUploadingFiles((prev) => [...prev, ...files.map((file) => file.name)])
    const { data, error } = await validateFiles(
      files.map((file) => ({
        name: file.name,
        size: file.size,
        type: file.type,
      })),
    )
    if (error.length > 0 || data.length === 0) {
      console.error("Error validating files:", error)
      toast({
        title: "Error validating files",
        description: "Please try again.",
        variant: "destructive",
      })
      setUploadingFiles(uploadingFiles.filter((file) => !files.map((f) => f.name).includes(file)))
      return
    }
    const errors = []
    const uploadedFiles = []
    for (const toUpload of data) {
      const fileToUpload = files.find((file) => file.name === toUpload.name)
      if (!fileToUpload) {
        errors.push({
          name: toUpload.name,
          error: "File not found",
        })
        setUploadingFiles(uploadingFiles.filter((file) => file !== toUpload.name))
        continue
      }
      const uploadRes = await fetch(toUpload.signedUrl, {
        method: "PUT",
        body: fileToUpload,
        headers: {
          "Content-Type": fileToUpload.type,
          "x-upsert": "false",
        },
      })
      if (!uploadRes.ok) {
        errors.push({
          name: toUpload.name,
          error: "Failed to upload file",
        })
        setUploadingFiles(uploadingFiles.filter((file) => file !== toUpload.name))
        continue
      }
      uploadedFiles.push({
        name: toUpload.name,
        path: toUpload.path,
        size: fileToUpload.size,
      })
      setUploadingFiles(uploadingFiles.filter((file) => file !== toUpload.name))
    }
    if (errors.length > 0) {
      console.error("Errors uploading files:", errors)
      toast({
        title: "Error uploading some files",
        description: "Please try again.",
        variant: "destructive",
      })
    }
    handleInputChange([...fullFormData.referenceFiles, ...uploadedFiles] as any, "referenceFiles")
  }

  const isPersonal = fullFormData.personalOrBrand === "personal"

  const markFieldAsTouched = (fieldName: string) => {
    setTouchedFields((prev) => new Set(prev).add(fieldName))
  }

  const shouldHighlightField = (fieldName: string) => {
    if (!touchedFields.has(fieldName)) return false

    // Check if this field is currently required based on personalOrBrand
    let filteredRequiredFields = [...requiredFields]
    if (fullFormData.personalOrBrand === "brand") {
      filteredRequiredFields = filteredRequiredFields.filter((field) => field !== "background")
    }

    if (!filteredRequiredFields.includes(fieldName)) return false

    // Check if the field is empty
    const fieldValue = fullFormData[fieldName as keyof z.infer<typeof researchLocalStorageSchema>]
    return (
      !fieldValue ||
      (fieldName === "overallGoals" && Array.isArray(fieldValue) && fieldValue.length === 0)
    )
  }

  return (
    <ResearchContext.Provider
      value={{
        user,
        platform,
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
        uploadingFiles,
        handleUploadFileToSupabase,
        requiredFields,
        touchedFields,
        markFieldAsTouched,
        shouldHighlightField,
      }}
    >
      {children}
      {/* for when files are uploading */}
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
