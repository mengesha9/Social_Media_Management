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
  getAgentResearchData,
  setAgentResearchData,
  clearAgentResearchData,
  PlatformType,
} from "@/utils/local-storage"
import { AgentInfo } from "@/types/agent"
import { trackOnboardingStep } from "@/lib/posthog-product-events"
import { InferSelectModel, onboardingTable } from "@squib/db"

// i hate to DJ-esque this is
const stepMap = {
  basics: 0,
  goals: 1,
  "voice-tone": 2,
  "post-length": 3,
  references: 4,
  review: 5,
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

  // LinkedIn-specific professional fields
  professionalTitle: "",
  companyOrOrganization: "",
  yearsOfExperience: "",

  overallGoals: [] as string[],
  audienceTarget: "",
  targetFunnel: "",
  productDescription: "",
  productValueProposition: "",
  accountGrowthGoals: "",
  brandAwarenessFeatures: "",
  additionalGoals: "",

  // LinkedIn-specific goals fields
  thoughtLeadershipFocus: "",
  professionalObjectives: "",
  contentStrategy: "",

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
  typicalPostLength: [15, 50] as [number, number],
  typicalReplyLength: [10, 30] as [number, number],
  additionalVoiceInfo: "",

  // LinkedIn-specific voice fields
  communicationApproach: "",
  professionalTone: "",
  contentTypes: "",

  mainTwitterAccount: "",
  otherTwitterAccounts: [] as string[],
  websites: [] as string[],
  linkedinUrl: "",
  additionalReferencesInfo: "",

  // LinkedIn-specific reference fields
  linkedinInfluencers: "",
  peopleToEmulate: "",
  competitors: "",

  referenceFiles: [] as {
    name: string
    path: string
    size: number
  }[],

  // Reddit-specific fields
  sortBy: "hot" as "hot" | "new" | "top" | "rising",
  targetSubreddits: [] as string[],
  avoidNSFW: true,
  engagementLevel: "medium" as "low" | "medium" | "high",
  postsMode: "approval" as "auto" | "approval" | "off",
  postsMaxPerWeek: 7,
  commentsMode: "approval" as "auto" | "approval" | "off",
  commentsMaxPerWeek: 21,
  upvotesEnabled: true,
}

const formObjectFromOnboardingData = (
  onboarding: UserInfoWithOnboarding["onboarding"],
  platform: "twitter" | "linkedin" | "reddit",
  agentId?: string,
) => {
  // Handle the case where onboarding is an array (multiple onboarding records)
  let onboardingData = null
  if (Array.isArray(onboarding)) {
    // Find the onboarding record for this specific agent
    onboardingData = agentId
      ? onboarding.find((o: InferSelectModel<typeof onboardingTable>) => o.agentId === agentId) || null
      : onboarding[0] || null // Fallback to first record if no agentId provided
  } else {
    onboardingData = onboarding
  }

  const obj: z.infer<typeof researchLocalStorageSchema> = {
    userId: onboardingData?.userId || "",
    personalOrBrand: onboardingData?.personalOrBrand || "",
    name: onboardingData?.name || "",
    shortDescription: onboardingData?.shortDescription || "",
    background: onboardingData?.background || "",
    serviceDescription: onboardingData?.serviceDescription || "",
    location: onboardingData?.location || "",
    industry: onboardingData?.industry || "",

    // LinkedIn-specific professional fields (not yet in DB schema)
    professionalTitle: (onboardingData as any)?.professionalTitle || "",
    companyOrOrganization: (onboardingData as any)?.companyOrOrganization || "",
    yearsOfExperience: (onboardingData as any)?.yearsOfExperience || "",

    overallGoals: onboardingData?.overallGoals || [],
    audienceTarget: onboardingData?.audienceTarget || "",
    targetFunnel: onboardingData?.targetFunnel || "",
    productDescription: onboardingData?.productDescription || "",
    productValueProposition: onboardingData?.productValueProposition || "",
    accountGrowthGoals: onboardingData?.accountGrowthGoals || "",
    brandAwarenessFeatures: onboardingData?.brandAwarenessFeatures || "",
    additionalGoals: onboardingData?.additionalGoals || "",

    // LinkedIn-specific goals fields (not yet in DB schema)
    thoughtLeadershipFocus: (onboardingData as any)?.thoughtLeadershipFocus || "",
    professionalObjectives: (onboardingData as any)?.professionalObjectives || "",
    contentStrategy: (onboardingData as any)?.contentStrategy || "",

    phrases: onboardingData?.phrases || [],
    humorScale: onboardingData?.humorScale || 50,
    sarcasmScale: onboardingData?.sarcasmScale || 50,
    imaginationScale: onboardingData?.imaginationScale || 50,
    optimismScale: onboardingData?.optimismScale || 50,
    empathyScale: onboardingData?.empathyScale || 50,
    humilityScale: onboardingData?.humilityScale || 50,
    languageFormalityScale: onboardingData?.languageFormalityScale || 50,
    languageConcisionScale: onboardingData?.languageConcisionScale || 50,
    languageComplexityScale: onboardingData?.languageComplexityScale || 50,
    languageEmojiScale: onboardingData?.languageEmojiScale || 50,
    typicalPostLength:
      onboardingData?.typicalPostLength || (platform === "linkedin" ? [150, 300] : [15, 50]),
    ...(platform === "twitter" && {
      typicalReplyLength: onboardingData?.typicalReplyLength || [10, 30],
    }),
    additionalVoiceInfo: onboardingData?.additionalVoiceInfo || "",

    // LinkedIn-specific voice fields (not yet in DB schema)
    communicationApproach: (onboardingData as any)?.communicationApproach || "",
    professionalTone: (onboardingData as any)?.professionalTone || "",
    contentTypes: (onboardingData as any)?.contentTypes || "",

    mainTwitterAccount: onboardingData?.mainTwitterAccount || "",
    otherTwitterAccounts: onboardingData?.otherTwitterAccounts || [],
    websites: onboardingData?.websites || [],
    linkedinUrl: onboardingData?.linkedinUrl || "",
    additionalReferencesInfo: onboardingData?.additionalReferencesInfo || "",

    // LinkedIn-specific reference fields (not yet in DB schema)
    linkedinInfluencers: (onboardingData as any)?.linkedinInfluencers || "",
    peopleToEmulate: (onboardingData as any)?.peopleToEmulate || "",
    competitors: (onboardingData as any)?.competitors || "",

    referenceFiles: onboardingData?.referenceFiles || [],

    // Reddit-specific fields (not yet in DB schema)
    sortBy: (onboardingData as any)?.sortBy || "hot",
    targetSubreddits: (onboardingData as any)?.targetSubreddits || [],
    avoidNSFW: typeof (onboardingData as any)?.avoidNSFW === "boolean" 
      ? (onboardingData as any).avoidNSFW 
      : (onboardingData as any)?.avoidNSFW !== "false",
    engagementLevel: (onboardingData as any)?.engagementLevel || "medium",
    postsMode: (onboardingData as any)?.postsMode || "approval",
    postsMaxPerWeek: (onboardingData as any)?.postsMaxPerWeek || 7,
    commentsMode: (onboardingData as any)?.commentsMode || "approval",
    commentsMaxPerWeek: (onboardingData as any)?.commentsMaxPerWeek || 21,
    upvotesEnabled: typeof (onboardingData as any)?.upvotesEnabled === "boolean"
      ? (onboardingData as any).upvotesEnabled
      : (onboardingData as any)?.upvotesEnabled !== "false",
  }

  return obj
}

const ResearchContext = createContext({
  didValuesLoad: false,
  fullFormData: baseDefaultValues,
  user: null as UserInfoWithOnboarding | null,
  platform: "twitter" as "twitter" | "linkedin" | "reddit",
  agentId: "" as string,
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
  clearResearchData: () => {},
})

export function ResearchProvider({
  children,
  user,
  agent,
}: {
  children: React.ReactNode
  user: UserInfoWithOnboarding
  agent: AgentInfo
}) {
  // Platform-specific default values
  const platformDefaults = {
    typicalPostLength: agent.client === "linkedin" ? [150, 300] : [15, 50],
    ...((agent.client === "twitter" || (agent.client as string) === "reddit") && { typicalReplyLength: [10, 30] }),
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
  const step = params?.get("step")

  // Platform-specific required fields
  const getRequiredFields = (platform: "twitter" | "linkedin" | "reddit") => {
    const baseFields = [
      "personalOrBrand",
      "name",
      "shortDescription",
      "background",
      "overallGoals",
    ]
    
    if (platform === "reddit") {
      return [...baseFields, "targetSubreddits"]
    }
    
    return baseFields
  }
  
  const requiredFields = getRequiredFields(agent.client)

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
      // Use agent-specific storage if agentId is available, otherwise use platform-specific
      const storedData = agent.id ? getAgentResearchData(agent.id) : getResearchData(agent.client)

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
      // If agentId is provided, we're resuming an existing draft - use onboarding data
      // If no agentId, we're creating a new agent - use empty defaults
      const defVals = agent.id
        ? formObjectFromOnboardingData(user.onboarding, agent.client, agent.id)
        : { ...baseDefaultValues, userId: user.id }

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
        (field) => {
          const value = data[field as keyof z.infer<typeof researchLocalStorageSchema>]
          if (!value) return true
          if (field === "overallGoals" && Array.isArray(value) && value.length === 0) return true
          return false
        }
      )

      setIsReviewAvailable(missingFields.length === 0)
      setDidValuesLoad(true)
    }

    loadValuesFromLocalStorage()
  }, [agent.client, agent.id])

  // Track when research step starts
  useEffect(() => {
    if (didValuesLoad && agent.id) {
      trackOnboardingStep('research', 'started', agent.id)
    }
  }, [didValuesLoad, agent.id])

  const handleSetFormStep = (step: number) => {
    console.log("=== handleSetFormStep Called ===")
    console.log("Requested step:", step)
    console.log("Current step before change:", formStep)
    console.log("Platform:", agent.client)
    
    setIsAnimatingStepChange(true)
    setTimeout(() => {
      console.log("Setting form step after animation delay...")
      setFormStep(step)
      setIsAnimatingStepChange(false)
      const stepName = Object.keys(stepMap).find(
        (key) => stepMap[key as keyof typeof stepMap] === step,
      )
      console.log("Step name:", stepName)
      console.log("New formStep set to:", step)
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
      const fieldSchema = researchLocalStorageSchema.shape[name]
      const validatedData = fieldSchema.safeParse(data)
      if (!validatedData.success) {
        return
      }

      const newData = { ...fullFormData, [name]: validatedData.data }

      // Use agent-specific storage if agentId is available, otherwise use platform-specific
      if (agent.id) {
        setAgentResearchData(agent.id, newData)
      } else {
        setResearchData(agent.client, newData)
      }

      let filteredRequiredFields = [...requiredFields]

      if (newData.personalOrBrand === "brand") {
        filteredRequiredFields = filteredRequiredFields.filter((field) => field !== "background")
      }

      const missingFields = filteredRequiredFields.filter(
        (field) => {
          const value = newData[field as keyof z.infer<typeof researchLocalStorageSchema>]
          if (!value) return true
          if (field === "overallGoals" && Array.isArray(value) && value.length === 0) return true
          return false
        }
      )
      setIsReviewAvailable(missingFields.length === 0)
      setFullFormData(newData)
    } catch (error) {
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
      (fieldName === "overallGoals" && Array.isArray(fieldValue) && fieldValue.length === 0) ||
      (fieldName === "targetSubreddits" && Array.isArray(fieldValue) && fieldValue.length === 0)
    )
  }

  const handleClearResearchData = () => {
    if (agent.id) {
      clearAgentResearchData(agent.id)
    } else {
      clearResearchData(agent.client)
    }
  }

  return (
    <ResearchContext.Provider
      value={{
        user,
        platform: agent.client,
        agentId: agent.id,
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
        clearResearchData: handleClearResearchData,
      }}
    >
      {children}
      {/* for when files are uploading */}
    </ResearchContext.Provider>
  )
}

export const useResearch = () => {
  const context = useContext(ResearchContext)
  if (!context) {
    throw new Error("useResearch must be used within a ResearchProvider")
  }
  return context
}
