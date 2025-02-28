"use client"

import { useReducer, useState } from "react"
import { usePathname, useRouter } from "next/navigation"

import { BuildSchema, ScrapeConfig, SocialSchema } from "@/hooks/agents/types"
import { StepNumber, Model, HttpStatusCode } from "@/hooks/agents/enums"
import { getBuildRoute } from "@/hooks/agents/helper"

import { EvalPost, EvaluationResponse } from "@/hooks/agents/types"
import {
  authenticateAccount,
  buildAgent,
  generateCharacter,
  generateEvaluationPosts,
  regenerateEvaluationPosts,
  scrapeCompetitors,
  scrapeWebsite,
  scrapeXProfile,
} from "./fetches"
import { toast } from "../use-toast"

const initialValues: BuildSchema = {
  username: "",
  password: "",
  email: "",
  competitors: [],
  websites: [],
  name: "",
  bio: [],
  system: "",
  lore: [],
  postExamples: [],
  adjectives: [],
  knowledge: [],
  topics: [],
  style: [],
  template: false,
  terms: false,
  model: Model.CLAUDE_3_SONNET,
  suggestedReplies: true,
  postRange: {
    min: 20,
    max: 80,
  },
}

const initialLoadingConfig: LoadingConfig = {
  isLoading: false,
  isComplete: true,
  details: {
    title: "Scraping Data",
    description: "In the process of scraping profile information",
  },
  steps: [],
}

type ModalContent = {
  title: string
  header: string
  description: string
  buttonText: string
  onButtonClick: () => void
}

type LoadingConfig = {
  isLoading: boolean
  isComplete: boolean
  details: {
    title: string
    description: string
  }
  steps: {
    id: number
    name: string
    loading: boolean
    complete: boolean
  }[]
}

type LoadingAction =
  | { type: "SET_LOADING_CONFIG"; payload: LoadingConfig }
  | {
      type: "UPDATE_LOADING_STEP"
      payload: {
        id: number
        updates: Partial<{ loading: boolean; complete: boolean }>
      }
    }
  | { type: "COMPLETE_LOADING_CONFIG" }

const loadingReducer = (
  state: LoadingConfig,
  action: LoadingAction
): LoadingConfig => {
  switch (action.type) {
    case "SET_LOADING_CONFIG":
      return action.payload
    case "UPDATE_LOADING_STEP":
      return {
        ...state,
        steps: state.steps.map((step) =>
          step.id === action.payload.id
            ? { ...step, ...action.payload.updates }
            : step
        ),
      }
    case "COMPLETE_LOADING_CONFIG":
      return {
        ...state,
        isLoading: false,
        isComplete: true,
      }
    default:
      return state
  }
}

type useBuildProps = {
  step: number
  defaultValues?: BuildSchema
  mode: "build" | "clone" | "modify"
  templateId?: string
  agentId?: string
}

const useBuild = ({
  step,
  defaultValues,
  mode,
  templateId,
  agentId,
}: useBuildProps) => {
  const pathname = usePathname()
  const router = useRouter()

  // Authentication
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [scrapeConfig, setScrapeConfig] = useState<ScrapeConfig>({
    xProfile: false,
    competitors: false,
    websites: false,
  })

  // Loading Config
  const [loadingConfig, dispatchLoading] = useReducer(
    loadingReducer,
    initialLoadingConfig
  )

  // Modal
  const [showModal, setShowModal] = useState(false)
  const [modalContent, setModalContent] = useState<ModalContent>({
    header: "",
    title: "",
    description: "",
    buttonText: "",
    onButtonClick: () => {},
  })

  // Evaluation
  const [generatedPosts, setGeneratedPosts] = useState<EvalPost[]>([])

  // Character Values
  const [values, setValues] = useState<BuildSchema>(
    mode === "build" ? initialValues : defaultValues || initialValues
  )

  // const cancelLoading = () => {
  //   dispatchLoading({
  //     type: "SET_LOADING_CONFIG",
  //     payload: initialLoadingConfig,
  //   })
  //   router.push(getBuildRoute(mode, StepNumber.SOCIAL, pathname, templateId))
  // }

  const updateValues = (values: Partial<BuildSchema>) => {
    setValues((prev) => ({ ...prev, ...values }))
  }

  const updateLoadingConfigStep = (
    id: number,
    updates: Partial<{ loading: boolean; complete: boolean }>
  ) => {
    dispatchLoading({ type: "UPDATE_LOADING_STEP", payload: { id, updates } })
  }

  const performScraping = async () => {
    try {
      updateLoadingConfigStep(1, { loading: true })
      const xResponse = await scrapeXProfile(values.username)
      const { status: xStatus, data: xProfileData, error: xError } = xResponse

      updateLoadingConfigStep(1, {
        loading: false,
        complete: xStatus === HttpStatusCode.OK,
      })

      if (xStatus !== HttpStatusCode.OK) {
        toast({
          title: "Scraping Error",
          description: xError,
        })
        throw new Error(xError)
      }

      updateLoadingConfigStep(2, { loading: true })
      const wResponse = await scrapeWebsite(values.websites || [])
      const { status: wStatus, data: wWebsiteData, error: wError } = wResponse

      updateLoadingConfigStep(2, {
        loading: false,
        complete: wStatus === HttpStatusCode.OK,
      })

      if (wStatus !== HttpStatusCode.OK) {
        toast({
          title: "Scraping Error",
          description: wError,
        })
        throw new Error(wError)
      }

      updateLoadingConfigStep(3, { loading: true })
      const cResponse = await scrapeCompetitors(values.competitors || [])
      const {
        status: cStatus,
        data: cCompetitorsData,
        error: cError,
      } = cResponse

      updateLoadingConfigStep(3, {
        loading: false,
        complete: cStatus === HttpStatusCode.OK,
      })

      if (cStatus !== HttpStatusCode.OK) {
        toast({
          title: "Scraping Error",
          description: cError,
        })
        throw new Error(cError)
      }

      updateLoadingConfigStep(4, { loading: true })
      const gResponse = await generateCharacter(values)
      const { status: gStatus, data: gCharacterData, error: gError } = gResponse

      updateLoadingConfigStep(4, {
        loading: false,
        complete: gStatus === HttpStatusCode.OK,
      })

      if (gStatus !== HttpStatusCode.OK) {
        toast({
          title: "Generation Error",
          description: gError,
        })
        throw new Error(gError)
      }

      // Dispatch action to complete loading config
      dispatchLoading({ type: "COMPLETE_LOADING_CONFIG" })
    } catch (error) {
      return
    }
  }

  const performGeneratingPosts = async () => {
    try {
      updateLoadingConfigStep(1, { loading: true })
      const gResponse = await generateEvaluationPosts()
      const { status: gStatus, data: gPostsData, error: gError } = gResponse

      updateLoadingConfigStep(1, {
        loading: false,
        complete: gStatus === HttpStatusCode.OK,
      })
      if (gStatus !== HttpStatusCode.OK) {
        toast({
          title: "Generation Error",
          description: gError,
        })
        return
      }
      setGeneratedPosts(gPostsData)
      dispatchLoading({ type: "COMPLETE_LOADING_CONFIG" })
    } catch (error) {
      return
    }
  }

  const performBuild = async () => {
    try {
      updateLoadingConfigStep(1, { loading: true })
      const gResponse = await buildAgent(values)
      const { status: gStatus, data: gPostsData, error: gError } = gResponse

      updateLoadingConfigStep(1, {
        loading: false,
        complete: gStatus === HttpStatusCode.OK,
      })

      if (gStatus !== HttpStatusCode.OK) {
        toast({
          title: "Generation Error",
          description: gError,
        })
        return
      }

      dispatchLoading({ type: "COMPLETE_LOADING_CONFIG" })
    } catch (error) {
      return
    }
  }

  const onNext = async (data?: Partial<BuildSchema>) => {
    const loadingSteps = []
    const stepIds = []

    switch (step) {
      case StepNumber.SOCIAL:
        router.push(
          getBuildRoute(
            mode,
            StepNumber.SCRAPING,
            pathname,
            templateId,
            agentId
          )
        )
        break
      case StepNumber.SCRAPING:
        if (data) {
          updateValues({
            competitors: data.competitors,
            websites: data.websites,
          })
        }
        router.push(
          getBuildRoute(
            mode,
            StepNumber.GENERATING_CHARACTER,
            pathname,
            templateId,
            agentId
          )
        )

        loadingSteps.push({
          id: 1,
          name: "X Profile Scrape",
          loading: false,
          complete: false,
        })
        stepIds.push({ xProfile: 1 })

        setScrapeConfig({
          ...scrapeConfig,
          websites: true,
        })
        loadingSteps.push({
          id: 2,
          name: "Website Scrape",
          loading: false,
          complete: false,
        })
        stepIds.push({ websites: 2 })

        setScrapeConfig({
          ...scrapeConfig,
          competitors: true,
        })
        loadingSteps.push({
          id: 3,
          name: "Competitors Scrape",
          loading: false,
          complete: false,
        })
        stepIds.push({ competitors: 3 })

        loadingSteps.push({
          id: 4,
          name: "Generating Character",
          loading: false,
          complete: false,
        })
        stepIds.push({ generatingCharacter: 4 })

        console.log("loadingSteps", loadingSteps)

        dispatchLoading({
          type: "SET_LOADING_CONFIG",
          payload: {
            ...loadingConfig,
            isLoading: true,
            isComplete: false,
            details: {
              title: "Scraping Data",
              description: "In the process of scraping profile information",
            },
            steps: loadingSteps,
          },
        })

        await performScraping()

        break
      case StepNumber.GENERATING_CHARACTER:
        router.push(
          getBuildRoute(mode, StepNumber.PROFILE, pathname, templateId, agentId)
        )
        break
      case StepNumber.PROFILE:
        if (data) {
          updateValues({
            name: data.name,
            bio: data.bio,
            system: data.system,
            lore: data.lore,
            postExamples: data.postExamples,
          })
        }
        router.push(
          getBuildRoute(mode, StepNumber.VOICE, pathname, templateId, agentId)
        )
        break
      case StepNumber.VOICE:
        if (data) {
          updateValues({
            adjectives: data.adjectives,
            knowledge: data.knowledge,
            topics: data.topics,
            style: data.style,
            template: data.template,
          })
        }
        router.push(
          getBuildRoute(
            mode,
            StepNumber.ADVANCED,
            pathname,
            templateId,
            agentId
          )
        )
        break
      case StepNumber.ADVANCED:
        if (data) {
          updateValues({
            model: data.model,
            suggestedReplies: data.suggestedReplies,
            postRange: data.postRange,
          })
        }
        router.push(
          getBuildRoute(
            mode,
            StepNumber.GENERATING_POSTS,
            pathname,
            templateId,
            agentId
          )
        )

        loadingSteps.push({
          id: 1,
          name: "Generating Posts",
          loading: false,
          complete: false,
        })
        stepIds.push({ generatingPosts: 1 })

        console.log("loadingSteps", loadingSteps)

        dispatchLoading({
          type: "SET_LOADING_CONFIG",
          payload: {
            ...loadingConfig,
            isLoading: true,
            isComplete: false,
            details: {
              title: "Generating Posts",
              description:
                "In the process of generating post using the agent’s provided characteristics.",
            },
            steps: loadingSteps,
          },
        })

        await performGeneratingPosts()

        break
      case StepNumber.GENERATING_POSTS:
        router.push(
          getBuildRoute(
            mode,
            StepNumber.EVALUATION,
            pathname,
            templateId,
            agentId
          )
        )
        break
      case StepNumber.BUILD:
        router.push("/dashboard/ai-agents")
        break
      default:
        console.log("Invalid step")
    }
  }

  const onBack = () => {
    switch (step) {
      case StepNumber.SOCIAL:
        router.push(
          getBuildRoute(mode, StepNumber.SOCIAL, pathname, templateId, agentId)
        )
        break
      case StepNumber.SCRAPING:
        router.push(
          getBuildRoute(mode, StepNumber.SOCIAL, pathname, templateId, agentId)
        )
        break
      case StepNumber.GENERATING_CHARACTER:
        router.push(
          getBuildRoute(mode, StepNumber.SOCIAL, pathname, templateId, agentId)
        )
        break
      case StepNumber.PROFILE:
        setShowModal(true)
        setModalContent({
          title: "Important Reminder",
          header: "Are you sure you want to go back?",
          description:
            "You will lose all progress and all changes made to the agent will be lost.",
          buttonText: "Back",
          onButtonClick: () => {
            setShowModal(false)
            router.push(
              getBuildRoute(
                mode,
                StepNumber.SOCIAL,
                pathname,
                templateId,
                agentId
              )
            )
          },
        })
        break
      case StepNumber.VOICE:
        router.push(
          getBuildRoute(mode, StepNumber.PROFILE, pathname, templateId, agentId)
        )
        break
      case StepNumber.ADVANCED:
        router.push(
          getBuildRoute(mode, StepNumber.VOICE, pathname, templateId, agentId)
        )
        break
      case StepNumber.GENERATING_POSTS:
        router.push(
          getBuildRoute(mode, StepNumber.PROFILE, pathname, templateId, agentId)
        )
        break
      case StepNumber.EVALUATION:
        router.push(
          getBuildRoute(mode, StepNumber.PROFILE, pathname, templateId, agentId)
        )
        break
      case StepNumber.BUILD:
        router.push(
          getBuildRoute(
            mode,
            StepNumber.EVALUATION,
            pathname,
            templateId,
            agentId
          )
        )
        break
      default:
        console.log("Invalid step")
    }
  }

  const onDeploy = async (
    evaluation: EvaluationResponse
  ): Promise<
    | {
        posts: Partial<EvalPost>[]
      }
    | undefined
  > => {
    if (evaluation.rejectedPosts.length > 0) {
      // Regenerate evaluation posts
      const response = await regenerateEvaluationPosts()
      const { status, data: evaluationPostsData, error } = response

      if (status !== HttpStatusCode.OK) {
        toast({
          title: "Generation Error",
          description: error,
        })
        return
      }

      return {
        posts: evaluationPostsData,
      }
    } else {
      router.push(
        getBuildRoute(mode, StepNumber.BUILD, pathname, templateId, agentId)
      )

      const loadingSteps = []
      const stepIds = []

      loadingSteps.push({
        id: 1,
        name: "Building Agent",
        loading: false,
        complete: false,
      })
      stepIds.push({ buildingAgent: 1 })

      console.log("loadingSteps", loadingSteps)

      dispatchLoading({
        type: "SET_LOADING_CONFIG",
        payload: {
          ...loadingConfig,
          isLoading: true,
          isComplete: false,
          details: {
            title: "Deploying Agent",
            description:
              "You’re almost there. Give us a few moments to get your agent up and running.",
          },
          steps: loadingSteps,
        },
      })

      await performBuild()
    }
  }

  const onAuthenticate = async (data: SocialSchema & { scrape: boolean }) => {
    updateValues({
      username: data.username,
      password: data.password,
      email: data.email,
    })
    const response = await authenticateAccount(
      data.username,
      data.password,
      data.email
    )
    const { status, data: authenticationData, error } = response

    if (status !== HttpStatusCode.OK) {
      toast({
        title: "Authentication Error",
        description: error,
      })
      return
    }

    setScrapeConfig({
      ...scrapeConfig,
      xProfile: data.scrape,
    })
    setIsAuthenticated(true)
  }

  return {
    step,
    onBack,
    onNext,
    onDeploy,
    onAuthenticate,
    values,
    generatedPosts,
    showModal,
    setShowModal,
    modalContent,
    isAuthenticated,
    loadingConfig,
  }
}

export default useBuild
