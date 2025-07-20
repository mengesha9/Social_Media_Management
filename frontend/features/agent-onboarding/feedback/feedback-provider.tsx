"use client"

import {
  feedbackPostSchema,
  feedbackReplySchema,
  fullFeedbackSchema,
} from "@/schemas/onboarding/feedback-schemas"
import { UserInfo, UserInfoWithOnboarding, UserInfoWithPostFeedbackDisplay } from "@/types/user"
import { useRouter, useSearchParams } from "next/navigation"
import React, { createContext, useContext, useState, useEffect } from "react"
import z from "zod"
import {
  getFeedbackData,
  setFeedbackData,
  clearFeedbackData,
  PlatformType,
} from "@/utils/local-storage"
import { InferSelectModel, onboardingTable } from "@squib/db"

const FeedbackContext = createContext<{
  fullFeedbackState: z.infer<typeof fullFeedbackSchema>
  setFullFeedbackState: (state: z.infer<typeof fullFeedbackSchema>) => void
  isRefining: boolean
  setIsRefining: (isRefining: boolean) => void
  didValuesLoad: boolean
  isAnimatingStepChange: boolean
  formStep: number | null
  handleSetFormStep: (step: number) => void
  handleItemStateChange: (
    approvalState: boolean | null,
    feedback: string | null,
    id: string,
  ) => void
  user: UserInfoWithOnboarding
  refinementCount: number
  setRefinementCount: (count: number) => void
  onboarding: InferSelectModel<typeof onboardingTable>
  agentPlatform: "twitter" | "linkedin" | null
}>({
  fullFeedbackState: [],
  setFullFeedbackState: () => {},
  isRefining: false,
  setIsRefining: () => {},
  didValuesLoad: false,
  isAnimatingStepChange: false,
  formStep: null,
  handleSetFormStep: () => {},
  handleItemStateChange: () => {},
  user: {} as UserInfoWithOnboarding,
  refinementCount: 0,
  setRefinementCount: () => {},
  onboarding: {} as InferSelectModel<typeof onboardingTable>,
  agentPlatform: null,
})

const stepMap = {
  posts: 0,
  replies: 1,
  review: 2,
}

export function FeedbackProvider({
  user,
  children,
  agentId,
}: {
  user: UserInfo<{ withOnboarding: true; withPostFeedbackDisplay: true }>
  children: React.ReactNode
  agentId: string
}) {
  const onboarding = user.onboarding.find((onboarding) => onboarding.agentId === agentId)
  const [fullFeedbackState, setFullFeedbackState] = useState<z.infer<typeof fullFeedbackSchema>>([])
  const [didValuesLoad, setDidValuesLoad] = useState(false)
  const [isAnimatingStepChange, setIsAnimatingStepChange] = useState(false)
  const [formStep, setFormStep] = useState<number | null>(null)
  const [isRefining, setIsRefining] = useState(onboarding?.generationStatus === "refining")
  const [refinementCount, setRefinementCount] = useState(onboarding?.refinementCount ?? 0)
  const params = useSearchParams()
  const router = useRouter()
  const step = params?.get("step")

  useEffect(() => {
    const loadValuesFromLocalStorage = () => {
      setDidValuesLoad(false)
      const storedData = getFeedbackData(onboarding?.platform!)
      if (storedData) {
        try {
          const parsedData = fullFeedbackSchema.safeParse(storedData)
          if (parsedData.success) {
            // check if we have new values
            if (user.postFeedbackDisplay.length > 0) {
              // check if any of the ids have changed
              const newIds = user.postFeedbackDisplay.map((post) => post.id)
              const oldIds = parsedData.data.map((post) => post.id)
              const idsChanged = !newIds.every((id, index) => id === oldIds[index])
              if (idsChanged) {
                // remove the old values from localstorage
                clearFeedbackData(onboarding?.platform!)
                loadFromDb()
                return
              }
            }
            setFullFeedbackState(parsedData.data)
            setDidValuesLoad(true)
          }
        } catch (error) {
          console.error(error)
          clearFeedbackData(onboarding?.platform!)
          loadFromDb()
        }
      } else {
        loadFromDb()
      }
    }
    const loadFromDb = () => {
      setDidValuesLoad(false)
      const userPosts: z.infer<typeof feedbackPostSchema>[] = []
      const userReplies: z.infer<typeof feedbackReplySchema>[] = []
      user.postFeedbackDisplay.forEach((post) => {
        if (post.type === "post") {
          userPosts.push({
            id: post.id,
            type: "post",
            post: post.post,
            thought: post.thought,
            selectedAdjective: post.selectedAdjective,
            topic: post.topic,
            isRejected: null,
            feedback: null,
          })
        } else {
          userReplies.push({
            id: post.id,
            type: "reply",
            post: post.post,
            replyingTo: post.replyingTo!,
            thought: post.thought,
            selectedAdjective: post.selectedAdjective,
            topic: post.topic,
            isRejected: null,
            feedback: null,
          })
        }
      })
      setFullFeedbackState([...userPosts, ...userReplies])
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
        (key) => stepMap[key as keyof typeof stepMap] === step,
      )
      if (stepName) {
        // Use the correct path based on platform
        if (onboarding?.platform === 'linkedin') {
          router.push(`/build-agent/${agentId}/curation?step=${stepName}`)
        } else {
          router.push(`/onboarding/curation/feedback?step=${stepName}`)
        }
      }
    }, 50)
  }

  const handleItemStateChange = (
    approvalState: boolean | null,
    feedback: string | null,
    id: string,
  ) => {
    const newState = fullFeedbackState.map((item) => {
      if (item.id === id) {
        return { ...item, isRejected: approvalState, feedback: feedback }
      }
      return item
    })
    setFeedbackData(onboarding?.platform!, newState)
    setFullFeedbackState(newState)
  }

  return (
    <FeedbackContext.Provider
      value={{
        fullFeedbackState,
        setFullFeedbackState,
        isRefining,
        setIsRefining,
        didValuesLoad,
        isAnimatingStepChange,
        formStep,
        handleSetFormStep,
        handleItemStateChange,
        user,
        refinementCount,
        setRefinementCount,
        onboarding: onboarding!,
        agentPlatform: onboarding?.platform as "twitter" | "linkedin" | null,
      }}
    >
      {children}
    </FeedbackContext.Provider>
  )
}

export default function useFeedback() {
  const context = useContext(FeedbackContext)
  if (!context) {
    throw new Error("useFeedback must be used within a FeedbackProvider")
  }
  return context
}
