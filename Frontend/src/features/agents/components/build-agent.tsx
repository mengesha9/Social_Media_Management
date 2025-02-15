"use client"

import React, { useEffect, useState, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { z } from "zod"
import { useAuth } from "@/context/auth-provider"
import { getTemplates } from "@/features/templates/api/use-templates"
import { Template } from "@/lib/types/template"
import { TemplateType } from "@/lib/enums/template"

import BuildMenu from "@/components/agents/build/build-menu"
import StepAdvance from "@/components/agents/build/forms/step-advance"
import StepAuth from "@/components/agents/build/forms/step-auth"
import StepProfile from "@/components/agents/build/forms/step-profile"
import StepVoice from "@/components/agents/build/forms/step-voice"
import StepEval from "@/components/agents/build/forms/step-eval"
import StandardHeader from "@/components/interface/header/standard-header"
import GridLayout from "@/components/layout/grid/grid-layout"
import GridSection from "@/components/layout/grid/grid-section"
import SectionLayout from "@/components/layout/section-layout"
import { evaluationArraySchema } from "@/features/agents/components/evaluation/dialog-evaluation"
import {
  AuthDataType,
  ProfileDataType,
  VoiceDataType,
  AdvanceDataType,
  useAgent,
  FetchAgentState,
  BackgroundDataType,
} from "@/hooks/use-agent"
import { LOCAL } from "@/lib/constants/agent-data"
import { useAgent as useAgentApi } from "../api/use-agent"
import { toast } from "@/hooks/use-toast"
import { useUpdateBackground } from "../api/update-background"
import { useUpdateProfile } from "../api/update-profile"
import { useUpdateAdvance } from "../api/update-advance"
import { useUpdateVoice } from "../api/update-voice"
import { useUpdateAgentStatus } from "../api/update-agent-status"
import AgentLoading from "@/components/agents/build/loading-states/agent-loading"
import usePrompt from "@/hooks/use-prompt"
import { useCreateAgent } from "../api/create-agent"
import DialogBilling from "@/components/agents/build/dialogs/dialog-billing"

interface BuildAgentProps {
  mode?: "build" | "edit"
  params?: Promise<{ agent_id: string }>
  onBuildAgent?: (agentValues: CharacterSchema) => void
  selectedAgentType?: string
}

export interface CharacterSchema {
  name: string
  plugins: string[]
  clients: string[]
  modelProvider: string
  settings: {
    secrets: Record<string, any>
    voice: {
      model: string
    }
  }
  system: string
  bio: string[]
  lore: string[]
  messageExamples: string[]
  postExamples: string[]
  adjectives: string[]
  topics: string[]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
}

interface Post {
  content: string
  tone: string
  purpose: string
  styleTechniques: string[]
}

interface AgentDataStructure {
  buildStep: number
  authData: { data: Record<string, any>; isComplete: boolean }
  backgroundData: { data: Record<string, any>; isComplete: boolean }
  profileData: { data: Record<string, any>; isComplete: boolean }
  voiceData: { data: Record<string, any>; isComplete: boolean }
  advanceData: { data: Record<string, any>; isComplete: boolean }
  data: {
    adjectives: string[]
    bio: string[]
    clients: string[]
    knowledge: string[]
    linkedIn: string
    lore: string[]
    messageExamples: { role: string; content: { text: string } }[][]
    modelProvider: string
    name: string
    plugins: any[]
    postExamples: string[]
    settings: {
      model: string
      POST_INTERVAL_MAX: string
      POST_INTERVAL_MIN: string
      TWITTER_EMAIL: string
      TWITTER_PASSWORD: string
      TWITTER_USERNAME: string
    }
    style: {
      all: string[]
      chat: string[]
      post: string[]
    }
    system: string
    topics: string[]
    website: string
  }
  mode: "build" | "edit"
}

interface TemplateCache {
  data: Template[]
  timestamp: number
}

const CACHE_DURATION = 5 * 60 * 1000 // 5 minutes
let templateCache: TemplateCache | null = null

const BuildAgent = ({
  mode = "build",
  params,
  onBuildAgent,
  selectedAgentType = "default",
}: BuildAgentProps) => {
  const { user } = useAuth()
  const [isLoadingPersona, setIsLoadingPersona] = useState(false)
  const [isRegenerating, setIsRegenerating] = useState(false)
  const [isPendingPayment, setIsPendingPayment] = useState(false)
  const { generatePersona, isLoading: isGeneratingPersona } = usePrompt()
  const [agentId, setAgentId] = useState<string | null>(null)
  const [isInitializing, setIsInitializing] = useState(false)
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [loadingStatus, setLoadingStatus] = useState("")
  const [showSuccess, setShowSuccess] = useState(false)
  const [isFormComplete, setIsFormComplete] = useState(false)
  const [pendingChanges, setPendingChanges] = useState<{
    background?: BackgroundDataType
    profile?: ProfileDataType
    voice?: VoiceDataType
    advance?: AdvanceDataType
  }>({})
  const { data: agentData, isLoading } = useAgentApi({ id: agentId || "" })
  const { mutate: updateBackground, data: backgroundDataResponse } =
    useUpdateBackground()
  const { mutate: updateProfile, data: profileDataResponse } =
    useUpdateProfile()
  const { mutate: updateVoice, data: voiceDataResponse } = useUpdateVoice()
  const { mutate: updateAdvance, data: advanceDataResponse } =
    useUpdateAdvance()
  const { mutate: updateAgentStatus } = useUpdateAgentStatus()
  const {
    buildStep,
    authData,
    backgroundData,
    profileData,
    voiceData,
    advanceData,
    finalState,
    updateState,
    checkProgress,
  } = useAgent({
    mode,
    defaultState: agentData as FetchAgentState,
  })
  const router = useRouter()
  const searchParams = useSearchParams()
  const [evaluationPosts, setEvaluationPosts] = useState<any[]>([])
  const [rejectedPostsVisible, setRejectedPostsVisible] = useState<Set<number>>(
    new Set()
  )
  const [postFeedback, setPostFeedback] = useState<{
    [key: number]: {
      metadata: string[]
      feedback: string
    }
  }>({})
  const [approvedPosts, setApprovedPosts] = useState<number[]>([])
  const [isLoadingPosts, setIsLoadingPosts] = useState(false)
  const createAgentMutation = useCreateAgent()
  const [isDeploying, setIsDeploying] = useState(false)
  const progressTimerRef = useRef<NodeJS.Timeout | null>(null)

  const { templates, isLoading: isLoadingTemplates } =
    mode === "build" ? getTemplates() : { templates: [], isLoading: false }
  const isLastStep = buildStep === 3 // Last step is advance settings

  const updateProgress = (
    start: number,
    end: number,
    duration: number = 500
  ) => {
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current)
    }

    const step = (end - start) / (duration / 30) // Update every 30ms
    let currentProgress = start

    progressTimerRef.current = setInterval(() => {
      if (currentProgress >= end) {
        if (progressTimerRef.current) {
          clearInterval(progressTimerRef.current)
        }
        return
      }
      currentProgress = Math.min(currentProgress + step, end)
      setLoadingProgress(currentProgress)
    }, 30)
  }

  const startLoading = () => {
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current)
    }

    setIsDeploying(true)
    setShowSuccess(false)
    setLoadingProgress(0) // Set initial progress immediately
    setLoadingStatus("Initializing agent...")

    // Start the initial phase (0-24%)
    updateProgress(0, 24, 1000)

    // Schedule the personality matrix phase (24-72%)
    setTimeout(() => {
      setLoadingStatus("Loading personality matrix...")
      updateProgress(24, 72, 2000)
    }, 1000)
  }

  const completeLoading = () => {
    // Clear any existing timers first
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current)
    }

    setLoadingStatus("Ready to engage")

    // Get the current progress and smoothly transition to 100%
    const currentProgress = loadingProgress

    return new Promise<void>((resolve) => {
      let progress = currentProgress
      const finalTimer = setInterval(() => {
        if (progress >= 100) {
          clearInterval(finalTimer)
          setLoadingProgress(100)
          setTimeout(() => {
            setShowSuccess(true)
            resolve()
          }, 500)
        } else {
          progress = Math.min(progress + 1, 100)
          setLoadingProgress(progress)
        }
      }, 30)
    })
  }

  useEffect(() => {
    const fetchTemplatesIfNeeded = async () => {
      const templateId = searchParams.get("templateId")
      if (!templateId || mode !== "build") return // Don't fetch if no template ID or not in build mode

      // Check cache first
      const now = Date.now()
      if (templateCache && now - templateCache.timestamp < CACHE_DURATION) {
        console.log("Using cached templates")
        // Find and apply template data from cache immediately
        const matchingTemplate = templateCache.data.find(
          (template) => template.id === templateId
        )
        if (matchingTemplate && matchingTemplate.character) {
          applyTemplateToForm(matchingTemplate)
        }
        return
      }

      // If no cache or expired, fetch fresh data
      try {
        const response = await fetch("http://localhost:8080/user/templates", {
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        })

        if (!response.ok) {
          throw new Error("Failed to fetch templates")
        }

        const data = await response.json()
        const transformedTemplates = Array.isArray(data)
          ? data.map((template: any) => ({
              id: template.id,
              name: template.character?.Data?.Name || "Untitled Template",
              type:
                template.character?.Data?.Clients?.[0]?.toLowerCase() ===
                "twitter"
                  ? TemplateType.X
                  : TemplateType.NOT_FOUND,
              description: template.character?.Data?.Bio?.[0] || "",
              users: 0,
              details: {
                content: template.details?.content || [],
              },
              category: (template.category?.charAt(0).toUpperCase() +
                template.category?.slice(1)) as "Industry" | "People",
              character: template.character,
              hotTemplate: template.hot_template || false,
            }))
          : []

        // Update cache
        templateCache = {
          data: transformedTemplates,
          timestamp: now,
        }

        // Find and apply template data immediately after fetching
        const matchingTemplate = transformedTemplates.find(
          (template) => template.id === templateId
        )
        if (matchingTemplate && matchingTemplate.character) {
          applyTemplateToForm(matchingTemplate)
        }
      } catch (error) {
        console.error("Error fetching templates:", error)
        toast({
          title: "Error Loading Template",
          description: "Failed to load template data. Please try again.",
          variant: "destructive",
        })
      }
    }

    fetchTemplatesIfNeeded()
  }, [searchParams, mode]) // Only depend on searchParams and mode

  // Helper function to apply template data to form
  const applyTemplateToForm = (template: Template) => {
    console.log("Applying template to form:", template)
    if (!template.character?.Data) {
      console.error("Template character data is missing")
      return
    }
    const templateData = template.character.Data

    // Update Background Data
    updateState("backgroundData", {
      isComplete: false,
      data: {
        linkedIn: templateData?.LinkedIn || "",
        website: templateData?.Website || "",
      },
    })

    // Update Profile Data
    updateState("profileData", {
      isComplete: false,
      data: {
        name: templateData?.Name || "",
        bio: templateData?.Bio || [],
        system: templateData?.System || "",
        lore: templateData?.Lore || [],
        postExamples: templateData?.PostExamples || [],
      },
    })

    // Update Voice Data
    updateState("voiceData", {
      isComplete: false,
      data: {
        adjectives: templateData?.Adjectives || [],
        knowledge: templateData?.Knowledge || [],
        topics: templateData?.Topics || [],
        style: templateData?.Style?.All || [],
        template: false,
        terms: false,
      },
    })

    // Update Advance Data with default values
    updateState("advanceData", {
      isComplete: false,
      data: {
        model: "claude-3-sonnet-20240229",
        postRange: {
          min: 1,
          max: 100,
        },
        suggestedReplies: true,
      },
    })

    console.log("Template data transformed and applied to form state")
  }

  useEffect(() => {
    const handleNavigation = async () => {
      const newAgentId = params ? (await params).agent_id : null
      setAgentId(newAgentId)
      const formStep = searchParams.get("formStep") || "2"
      const basePath = newAgentId
        ? `/dashboard/ai-agents/newModify/${newAgentId}?formStep=${formStep}`
        : `/dashboard/ai-agents/newBuild?formStep=${formStep}`

      const currentBuildStep = searchParams.get("buildStep")

      if (
        currentBuildStep === null ||
        parseInt(currentBuildStep) !== buildStep
      ) {
        router.push(`${basePath}&buildStep=${buildStep}`, { scroll: false })
      }
    }

    handleNavigation()
  }, [params, router, searchParams, buildStep])

  useEffect(() => {
    if (backgroundDataResponse) {
      toast({
        title: "Background Data Updated",
        description: "Your background data has been updated successfully",
      })
    }
  }, [backgroundDataResponse])

  useEffect(() => {
    if (profileDataResponse) {
      toast({
        title: "Profile Data Updated",
        description: "Your profile data has been updated successfully",
      })
    }
  }, [profileDataResponse])

  useEffect(() => {
    if (voiceDataResponse) {
      toast({
        title: "Voice Data Updated",
        description: "Your voice data has been updated successfully",
      })
    }
  }, [voiceDataResponse])

  useEffect(() => {
    if (advanceDataResponse) {
      toast({
        title: "Advance Data Updated",
        description: "Your advance data has been updated successfully",
      })
    }
  }, [advanceDataResponse])

  useEffect(() => {
    const { steps, completedSteps } = checkProgress()
    console.log("Progress Check:", { steps, completedSteps, buildStep })
    console.log("Current States:", {
      authData: authData?.isComplete,
      backgroundData: backgroundData?.isComplete,
      profileData: profileData?.isComplete,
      voiceData: voiceData?.isComplete,
      advanceData: advanceData?.isComplete,
    })
    setIsFormComplete(completedSteps === steps)
  }, [buildStep, authData, backgroundData, profileData, voiceData, advanceData])

  useEffect(() => {
    if (agentData) {
      console.log("(build) agentData: ", agentData)
    }
  }, [agentData])

  // Initialize advance data as complete if it has default values
  useEffect(() => {
    if (advanceData?.data && !advanceData.isComplete) {
      console.log("Initializing advance data as complete:", advanceData.data)
      updateState("advanceData", {
        isComplete: true,
        data: advanceData.data,
      })
    }
  }, [advanceData?.data])

  let buildComponent

  const onCancelBuild = () => {
    if (mode === "build") {
      localStorage.removeItem(LOCAL.AGENT_STATE)
    } else {
      console.log("Default data")
    }
  }

  const onCompleteBuild = async () => {
    console.log("Completing Build")
    const { steps, completedSteps } = checkProgress()

    if (completedSteps === steps) {
      // Check if all posts are approved
      const allPostsApproved =
        approvedPosts.length === evaluationPosts.length &&
        evaluationPosts.length > 0

      if (!allPostsApproved) {
        toast({
          title: "Posts Not Approved",
          description:
            "Please approve all generated posts before creating the agent.",
          variant: "destructive",
        })
        return
      }

      // Check if user has paid
      const hasPaid = localStorage.getItem("hasPaid") === "true"
      if (!hasPaid) {
        setIsPendingPayment(true)
        return
      }

      console.log("Final state being sent:", finalState)
      const characterData = transformToCharacterSchema({
        backgroundData: backgroundData?.data,
        profileData: profileData?.data,
        voiceData: voiceData?.data,
        advanceData: advanceData?.data,
      })

      try {
        const apiConfig = {
          buildStep: characterData.buildStep,
          authData: characterData.authData,
          backgroundData: characterData.backgroundData,
          profileData: characterData.profileData,
          voiceData: characterData.voiceData,
          advanceData: characterData.advanceData,
          data: characterData.data,
          mode: characterData.mode,
        }

        setLoadingStatus("Establishing connections...")
        const result = await createAgentMutation.mutateAsync({
          json: apiConfig,
        })

        if (result.success) {
          setAgentId(result.agentId)
          await completeLoading()

          toast({
            title: "Agent Created",
            description: `Successfully created agent with ID: ${result.agentId}`,
          })
        }
      } catch (error) {
        console.error("Error creating agent:", error)
        toast({
          title: "Error Creating Agent",
          description:
            error instanceof Error ? error.message : "Unknown error occurred",
          variant: "destructive",
        })
        setIsDeploying(false)
      }
    } else {
      toast({
        title: "Not all steps completed",
        description: "Please complete all steps before building your agent",
        variant: "destructive",
      })
      setIsDeploying(false)
    }
  }

  const onCompletePayment = () => {
    setIsPendingPayment(false)
    localStorage.setItem("hasPaid", "true")
    onCompleteBuild()
  }

  const onUpdateAuthData = (values: AuthDataType) => {
    if (mode === "build") {
      // TODO: Add steps for attaining authorization
      const newData = {
        isComplete: true, // TODO: Change to boolean based on the response of the authorization
        data: values,
      }
      updateState("authData", newData)
    } else {
      const newData = {
        isComplete: true,
        data: values,
      }
      updateState("authData", newData)
    }
  }

  const onUpdateBackgroundData = async (values: BackgroundDataType) => {
    if (mode === "build") {
      const newData = {
        isComplete: true,
        data: values,
      }
      console.log("Setting background data in build mode:", values)
      updateState("backgroundData", newData)
      console.log("values", values)
      try {
        const persona = await generatePersona([values.linkedIn])
        console.log("persona", persona)
        updateState("buildStep", 1)
      } catch (error) {
        console.error("Error generating persona", error)
      }
    } else {
      const newData = {
        isComplete: true,
        data: values,
      }
      console.log("Setting background data in modify mode:", values)
      updateState("backgroundData", newData)
      setPendingChanges((prev) => ({
        ...prev,
        background: values,
      }))
    }
  }

  const onUpdateProfileData = (values: ProfileDataType) => {
    if (mode === "build") {
      const newData = {
        isComplete: true,
        data: values,
      }
      updateState("profileData", newData)
    } else {
      const newData = {
        isComplete: true,
        data: values,
      }
      updateState("profileData", newData)
      setPendingChanges((prev) => ({
        ...prev,
        profile: values,
      }))
    }
  }

  const onUpdateVoiceData = (values: VoiceDataType) => {
    if (mode === "build") {
      const newData = {
        isComplete: true,
        data: values,
      }
      updateState("voiceData", newData)
    } else {
      const newData = {
        isComplete: true,
        data: values,
      }
      updateState("voiceData", newData)
      setPendingChanges((prev) => ({
        ...prev,
        voice: values,
      }))
    }
  }

  const onUpdateAdvanceData = async (values: AdvanceDataType) => {
    if (mode === "build") {
      const newData = {
        isComplete: true,
        data: values,
      }
      updateState("advanceData", newData)

      const { steps, completedSteps } = checkProgress()
      setIsFormComplete(completedSteps === steps)

      if (completedSteps === steps) {
        try {
          setIsLoadingPosts(true)

          // Create character and evaluate
          const formData = {
            background: backgroundData?.data,
            profile: profileData?.data,
            voice: voiceData?.data,
            advance: values,
          }

          const createResponse = await fetch("/api/character/create", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formData),
          })

          if (!createResponse.ok) throw new Error("Failed to create character")
          const { characterId } = await createResponse.json()

          const evalResponse = await fetch("/api/character/eval", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ characterId }),
          })

          if (!evalResponse.ok) throw new Error("Failed to evaluate character")

          const posts = await evalResponse.json()
          setLoadingProgress(100)
          setLoadingStatus("Posts generated successfully!")
          setEvaluationPosts(posts)
          setApprovedPosts([])
          setRejectedPostsVisible(new Set())
          setPostFeedback({})

          // Transition to evaluation step
          setTimeout(() => {
            setIsLoadingPosts(false)
            updateState("buildStep", 4)
          }, 500)
        } catch (error) {
          console.error("Evaluation error:", error)
          setIsLoadingPosts(false)
          toast({
            title: "Evaluation Error",
            description: "Failed to evaluate character. Please try again.",
            variant: "destructive",
          })
        }
      }
    } else {
      const newData = {
        isComplete: true,
        data: values,
      }
      updateState("advanceData", newData)
      setPendingChanges((prev) => ({
        ...prev,
        advance: values,
      }))

      try {
        setIsLoadingPosts(true)

        // Create character and evaluate with modified data
        const formData = {
          background: backgroundData?.data,
          profile: profileData?.data,
          voice: voiceData?.data,
          advance: values,
        }

        const createResponse = await fetch("/api/character/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        })

        if (!createResponse.ok) throw new Error("Failed to create character")
        const { characterId } = await createResponse.json()

        const evalResponse = await fetch("/api/character/eval", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ characterId }),
        })

        if (!evalResponse.ok) throw new Error("Failed to evaluate character")

        const posts = await evalResponse.json()
        setLoadingProgress(100)
        setLoadingStatus("Posts generated successfully!")
        setEvaluationPosts(posts)
        setApprovedPosts([])
        setRejectedPostsVisible(new Set())
        setPostFeedback({})

        // Transition to evaluation step
        setTimeout(() => {
          setIsLoadingPosts(false)
          updateState("buildStep", 4)
        }, 500)
      } catch (error) {
        console.error("Evaluation error:", error)
        setIsLoadingPosts(false)
        toast({
          title: "Evaluation Error",
          description: "Failed to evaluate character. Please try again.",
          variant: "destructive",
        })
      }
    }
  }

  const onApprovePost = (index: number) => {
    if (approvedPosts.includes(index)) {
      // If already approved, deselect it
      setApprovedPosts((prev) => prev.filter((i) => i !== index))
    } else {
      // If it was rejected, clear rejection state
      if (postFeedback[index]) {
        const newFeedback = { ...postFeedback }
        delete newFeedback[index]
        setPostFeedback(newFeedback)

        setRejectedPostsVisible((prev) => {
          const newSet = new Set(prev)
          newSet.delete(index)
          return newSet
        })
      }
      setApprovedPosts((prev) => [...prev, index])
    }
  }

  const onRejectPost = (index: number) => {
    if (rejectedPostsVisible.has(index)) {
      // If already rejected, deselect it
      setRejectedPostsVisible((prev) => {
        const newSet = new Set(prev)
        newSet.delete(index)
        return newSet
      })

      const newFeedback = { ...postFeedback }
      delete newFeedback[index]
      setPostFeedback(newFeedback)
    } else {
      // If it was approved, remove from approved
      setApprovedPosts((prev) => prev.filter((i) => i !== index))

      setPostFeedback((prev) => ({
        ...prev,
        [index]: { metadata: [], feedback: "" },
      }))

      setRejectedPostsVisible((prev) => {
        const newSet = new Set(prev)
        newSet.add(index)
        return newSet
      })
    }
  }

  const transformToCharacterSchema = (formData: {
    backgroundData?: BackgroundDataType
    profileData?: ProfileDataType
    voiceData?: VoiceDataType
    advanceData?: AdvanceDataType
  }): AgentDataStructure => {
    const { backgroundData, profileData, voiceData, advanceData } = formData

    const agentData: AgentDataStructure = {
      buildStep: buildStep,
      authData: authData || { data: {}, isComplete: false },
      backgroundData: {
        data: backgroundData || {},
        isComplete: backgroundData !== undefined,
      },
      profileData: {
        data: profileData || {},
        isComplete: profileData !== undefined,
      },
      voiceData: {
        data: voiceData || {},
        isComplete: voiceData !== undefined,
      },
      advanceData: {
        data: advanceData || {},
        isComplete: advanceData !== undefined,
      },
      data: {
        adjectives: voiceData?.adjectives || [],
        bio: profileData?.bio || [],
        clients: ["twitter"],
        knowledge: voiceData?.knowledge || [],
        linkedIn: backgroundData?.linkedIn || "",
        lore: profileData?.lore || [],
        messageExamples: [],
        modelProvider: "together",
        name: profileData?.name || "",
        plugins: [],
        postExamples: profileData?.postExamples || [],
        settings: {
          model: advanceData?.model || "claude-3-sonnet-20240229",
          POST_INTERVAL_MAX: advanceData?.postRange?.max?.toString() || "100",
          POST_INTERVAL_MIN: advanceData?.postRange?.min?.toString() || "1",
          TWITTER_EMAIL: authData?.data?.email || "",
          TWITTER_PASSWORD: authData?.data?.password || "",
          TWITTER_USERNAME: authData?.data?.username || "",
        },
        style: {
          all: voiceData?.style || [],
          chat: [],
          post: [],
        },
        system: profileData?.system || "",
        topics: voiceData?.topics || [],
        website: backgroundData?.website || "",
      },
      mode: mode,
    }

    return agentData
  }

  const getCharacterId = (characterData: AgentDataStructure) => {
    return (
      characterData.data.name.toLowerCase().replace(/\s+/g, "-") ||
      "unnamed-agent"
    )
  }

  const onApproveEvaluation = async (
    values: z.infer<typeof evaluationArraySchema>
  ) => {
    startLoading()

    const acceptedPosts = values.posts.filter(
      (post) => post.status === "accepted"
    )
    const rejectedPosts = values.posts.filter(
      (post) => post.status === "declined"
    )
    const improvements = rejectedPosts.map((post) => ({
      post: evaluationPosts.find((p: Post) => p.content === post.postContent),
      metadata: post.metaData,
      feedback: post.evaluationPrompt,
    }))

    try {
      // If there are rejected posts, regenerate the character
      if (rejectedPosts.length > 0) {
        setIsRegenerating(true)
        setIsLoadingPosts(true)

        // Validate that all required data exists
        if (
          !backgroundData?.data ||
          !profileData?.data ||
          !voiceData?.data ||
          !advanceData?.data
        ) {
          toast({
            title: "Missing Data",
            description:
              "Some character data is missing. Please complete all sections.",
            variant: "destructive",
          })
          return
        }

        // Transform the form data into the character schema
        const characterData = transformToCharacterSchema({
          backgroundData: backgroundData.data,
          profileData: profileData.data,
          voiceData: voiceData.data,
          advanceData: advanceData.data,
        })

        const characterId = getCharacterId(characterData)

        const updateResponse = await fetch("/api/character/update", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            characterData,
            feedback: {
              acceptedPosts,
              rejectedPosts,
              improvements,
            },
            characterId,
          }),
        })

        if (!updateResponse.ok) {
          const errorData = await updateResponse.json()
          throw new Error(errorData.error || "Failed to update character")
        }

        const updatedCharacter = await updateResponse.json()

        // Transform the updated character back to form format
        const transformedVoiceData = {
          adjectives: updatedCharacter.adjectives || [],
          knowledge: [], // This field exists in the form but not in the character schema
          topics: updatedCharacter.topics || [],
          style: updatedCharacter.style?.all || [],
          template: voiceData.data.template || false,
          terms: voiceData.data.terms || false,
        }

        const transformedProfileData = {
          name: updatedCharacter.name || "",
          bio: updatedCharacter.bio || [],
          system: updatedCharacter.system || "",
          lore: updatedCharacter.lore || [],
          postExamples: updatedCharacter.postExamples || [],
        }

        // Update the local state with the transformed data
        updateState("profileData", {
          isComplete: true,
          data: transformedProfileData,
        })
        updateState("voiceData", {
          isComplete: true,
          data: transformedVoiceData,
        })
        updateState("advanceData", {
          isComplete: true,
          data: {
            ...advanceData.data,
            model:
              updatedCharacter.settings?.voice?.model || advanceData.data.model,
          },
        })

        // Get new evaluation posts
        const evalResponse = await fetch("/api/character/eval", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            characterId,
          }),
        })

        if (!evalResponse.ok) {
          throw new Error("Failed to evaluate character")
        }

        const posts = await evalResponse.json()
        setEvaluationPosts(posts)
        // Reset all post-related states when new posts are received
        setApprovedPosts([])
        setRejectedPostsVisible(new Set())
        setPostFeedback({})
        setIsRegenerating(false)
      } else {
        if (mode === "edit") {
          // In modify mode, call the UpdateOrStartUserAgent endpoint
          const apiConfig = transformToCharacterSchema({
            backgroundData: backgroundData?.data,
            profileData: profileData?.data,
            voiceData: voiceData?.data,
            advanceData: advanceData?.data,
          })

          try {
            const updateResponse = await fetch(
              `http://agents.localhost.com:8080/user/agent/${agentId}`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-User-ID": user?.uid || "",
                },
                body: JSON.stringify(apiConfig),
              }
            )

            if (!updateResponse.ok) {
              throw new Error("Failed to update and start agent")
            }

            toast({
              title: "Agent Updated",
              description:
                "Your agent has been updated and started successfully.",
            })

            await completeLoading()
          } catch (error) {
            console.error("Error updating agent:", error)
            toast({
              title: "Error Updating Agent",
              description:
                error instanceof Error
                  ? error.message
                  : "Unknown error occurred",
              variant: "destructive",
            })
            setIsDeploying(false)
          }
        } else {
          setLoadingStatus("Establishing connections...")
          await onCompleteBuild()
        }
      }
    } catch (error) {
      console.error("Character update error:", error)
      toast({
        title: "Update Error",
        description: "Failed to update character. Please try again.",
        variant: "destructive",
      })
      setIsRegenerating(false)
    } finally {
      setIsLoadingPosts(false)
    }
  }

  switch (buildStep) {
    case 0:
      buildComponent = (
        <StepAuth
          defaultData={{
            authData: authData,
            backgroundData: backgroundData,
          }}
          onUpdateAuth={(values) => onUpdateAuthData(values as AuthDataType)}
          onUpdateBackground={(values) =>
            onUpdateBackgroundData(values as BackgroundDataType)
          }
          onCancel={onCancelBuild}
          mode={mode === "edit" ? "modify" : "build"}
          isLastStep={isLastStep}
          onContinue={() => updateState("buildStep", 1)}
        />
      )
      break
    case 1:
      buildComponent = (
        <StepProfile
          defaultData={profileData?.data}
          onContinue={() => updateState("buildStep", 2)}
          onPrevious={() => updateState("buildStep", 0)}
          onUpdateData={onUpdateProfileData}
          onCancel={onCancelBuild}
          mode={mode === "edit" ? "modify" : "build"}
          isLastStep={isLastStep}
        />
      )
      break
    case 2:
      buildComponent = (
        <StepVoice
          defaultData={voiceData?.data}
          onContinue={() => updateState("buildStep", 3)}
          onPrevious={() => updateState("buildStep", 1)}
          onUpdateData={onUpdateVoiceData}
          onCancel={onCancelBuild}
          mode={mode === "edit" ? "modify" : "build"}
          isLastStep={isLastStep}
        />
      )
      break
    case 3:
      buildComponent = (
        <StepAdvance
          defaultData={advanceData?.data}
          onPrevious={() => updateState("buildStep", 2)}
          onUpdateData={onUpdateAdvanceData}
          onCancel={onCancelBuild}
          mode={mode === "edit" ? "modify" : "build"}
          isLastStep={isLastStep}
          isFormComplete={isFormComplete}
        />
      )
      break
    case 4:
      buildComponent = (
        <StepEval
          onPrevious={() => updateState("buildStep", 3)}
          onUpdateData={onApproveEvaluation}
          onCancel={onCancelBuild}
          mode={mode === "edit" ? "modify" : "build"}
          isLastStep={isLastStep}
          evaluationPosts={evaluationPosts}
          isLoadingPosts={isLoadingPosts}
          onApprovePost={onApprovePost}
          onRejectPost={onRejectPost}
          approvedPosts={approvedPosts}
          rejectedPostsVisible={rejectedPostsVisible}
          postFeedback={postFeedback}
          setPostFeedback={setPostFeedback}
        />
      )
      break
    default:
      buildComponent = <></>
  }

  const agentConfig: { [key: string]: string } = {
    x: "X",
    instagram: "Instagram",
  }

  const headerConfig = {
    title: `Build your ${agentConfig[selectedAgentType || "AI"]} agent`,
    subtitle: `Create your ${agentConfig[selectedAgentType || "AI"]} agent in easy steps`,
  }

  useEffect(() => {
    return () => {
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current)
      }
    }
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <DialogBilling
        isOpen={isPendingPayment}
        toggleOpen={() => setIsPendingPayment((prev) => !prev)}
        agentSetup={{
          agentType: selectedAgentType,
          payment: false,
          formStep: buildStep,
          evaluation: false,
        }}
        onComplete={onCompletePayment}
      />
      {isInitializing || isDeploying || (buildStep === 4 && showSuccess) ? (
        <AgentLoading
          loadingProgress={loadingProgress}
          loadingStatus={loadingStatus}
          showSuccess={showSuccess}
          createdAgentId={agentId || ""}
          type="agent"
          hideHeaderAndSidebar={true}
        />
      ) : (
        <SectionLayout
          flexDirection="column"
          horizontalPadding="none"
          className="h-full"
        >
          <StandardHeader
            title={`${mode === "build" ? "Build" : "Modify"} your AI agent`}
            subtitle={`${mode === "build" ? "Create your Twitter agent in easy steps" : "Easily update your Twitter agent to keep it current"}`}
            size="md"
          />
          <GridLayout fullScreen columns={4} gap="md">
            <GridSection columns={1}>
              <BuildMenu
                buildStep={buildStep}
                setBuildStep={(step) => updateState("buildStep", step)}
                steps={checkProgress().steps}
                completedSteps={checkProgress().completedSteps}
                mode={mode === "edit" ? "modify" : "build"}
              />
            </GridSection>
            <GridSection columns={3}>
              {isLoadingPosts ? (
                <AgentLoading
                  loadingProgress={loadingProgress}
                  loadingStatus={loadingStatus}
                  type="posts"
                />
              ) : isLoading ? (
                <div>Loading</div>
              ) : (
                buildComponent
              )}
            </GridSection>
          </GridLayout>
        </SectionLayout>
      )}
    </div>
  )
}

export default BuildAgent
