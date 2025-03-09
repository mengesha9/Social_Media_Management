"use client"

import { useReducer, useState } from "react"
import { usePathname, useRouter } from "next/navigation"

import { User } from "@supabase/supabase-js"

import {
  BuildSchema,
  CharacterEvaluation,
  EvaluationPost,
  LoadingConfig,
  LoadingStep,
} from "@/hooks/agents/types"
import { StepNumber, Model, HttpStatusCode } from "@/hooks/agents/enums"
import { getBuildRoute } from "@/hooks/agents/helper"

import { buildAction } from "./fetches"
import { toast } from "../use-toast"
import { LoadingSteps, templateData } from "./constants"

const initialValues: BuildSchema = {
  username: "",
  password: "",
  email: "",
  scrape: false,
  websites: [],
  twitterAccount: [],
  name: "",
  bio: [],
  system: "",
  lore: [],
  postExamples: [],
  messageExamples: [],
  adjectives: [],
  knowledge: [],
  topics: [],
  styleAll: [],
  stylePost: [],
  styleChat: [],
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
    title: "",
    description: "",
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
  user?: User
}

const useBuild = ({
  step,
  defaultValues,
  mode,
  templateId,
  agentId,
  user,
}: useBuildProps) => {
  const pathname = usePathname()
  const router = useRouter()

  console.log("User: ", user)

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
  const [generatedPosts, setGeneratedPosts] = useState<EvaluationPost[]>([])
  const [evaluationCharacterId, setEvaluationCharacterId] = useState<string>("")

  // Character Values
  const [values, setValues] = useState<BuildSchema>(
    mode === "build" ? initialValues : defaultValues || initialValues
  )

  const updateValues = (values: Partial<BuildSchema>) => {
    setValues((prev) => ({ ...prev, ...values }))
  }

  const updateLoadingConfigStep = (
    id: number,
    updates: Partial<{ loading: boolean; complete: boolean }>
  ) => {
    dispatchLoading({ type: "UPDATE_LOADING_STEP", payload: { id, updates } })
  }

  const onFetch = async (
    action: string,
    body?: Partial<BuildSchema> | { characterId: string }
  ): Promise<{
    status: number
    data?: EvaluationPost[] | string | BuildSchema
    error?: string
  }> => {
    switch (action) {
      case "scrape":
        if (!body) {
          console.log("User: ", user)

          return {
            status: HttpStatusCode.BAD_REQUEST,
            error: "No body provided",
          }
        }

        const scrapeData = await buildAction.onScrape(body as BuildSchema)

        return {
          status: scrapeData.status,
          data: scrapeData.data,
          error: scrapeData.error,
        }
      case "evaluate-character":
        if (!body) {
          return {
            status: HttpStatusCode.BAD_REQUEST,
            error: "No body provided",
          }
        }

        const evaluateCharacterData = await buildAction.onEvaluateCharacter(
          body as BuildSchema
        )

        return {
          status: evaluateCharacterData.status,
          data: evaluateCharacterData.data,
          error: evaluateCharacterData.error,
        }
      case "evaluate-posts":
        if (!body || !("characterId" in body)) {
          return {
            status: HttpStatusCode.BAD_REQUEST,
            error: "No characterId provided",
          }
        }

        const evaluatePostsData = await buildAction.onEvaluatePosts(
          body.characterId
        )

        return {
          status: evaluatePostsData.status,
          data: evaluatePostsData.data,
          error: evaluatePostsData.error,
        }
      case "deploy":
        if (!body) {
          return {
            status: HttpStatusCode.BAD_REQUEST,
            error: "No body provided",
          }
        }

        const deployData = await buildAction.onDeploy(
          body as BuildSchema,
          user as User,
          mode as "build" | "clone" | "modify"
        )

        return {
          status: deployData.status,
          data: deployData.data,
          error: deployData.error,
        }
      default:
        return {
          status: HttpStatusCode.BAD_REQUEST,
          error: "Invalid action",
        }
    }
  }

  const completeSteps = async (steps: LoadingStep[]) => {
    let evaluationCharacterId = ""

    try {
      for (const step of steps) {
        updateLoadingConfigStep(step.id, { loading: true })

        try {
          const response = await onFetch(
            step.action,
            step.action === "evaluate-posts" && evaluationCharacterId
              ? { characterId: evaluationCharacterId }
              : step.body
          )

          updateLoadingConfigStep(step.id, {
            loading: false,
            complete: response?.status === HttpStatusCode.OK,
          })

          if (response?.status !== HttpStatusCode.OK) {
            toast({
              title: "Fetch Error",
              description: response?.error,
            })
            break
          }

          if (step.action === "scrape") {
            const { data } = response
            console.log("Scrape Data: ", data)
            // TODO: Assign the data to the values
          } else if (step.action === "evaluate-character") {
            const { data } = response
            evaluationCharacterId = data as string
            setEvaluationCharacterId(data as string)
          } else if (step.action === "evaluate-posts") {
            const { data } = response
            setGeneratedPosts(data as EvaluationPost[])
          } else if (step.action === "deploy") {
            const { data } = response
            console.log("Agent ID: ", data)
            // Redirect to the agent dashboard
            if (data) {
              toast({
                title: "Success",
                description: "Your agent has been successfully deployed!",
              })
              setTimeout(() => {
                router.push(`/dashboard/ai-agents?success=true&agentId=${data}`)
              }, 2000) // Add a small delay to show the success message
            }
          }
        } catch (error) {
          updateLoadingConfigStep(step.id, { loading: false })
          console.log(error)
          toast({
            title: "Step Error",
            description:
              error instanceof Error ? error.message : "Unknown error",
          })
          break
        }
      }
      dispatchLoading({ type: "COMPLETE_LOADING_CONFIG" })
    } catch (error) {
      console.log(error)
      toast({
        title: "Complete Error",
        description: error instanceof Error ? error.message : "Unknown error",
      })
      return
    }
  }

  const createLoadingSteps = (
    items: {
      name: string
      action: string
      body?: Partial<BuildSchema>
    }[]
  ) => {
    const loadingSteps: LoadingStep[] = []

    items.forEach((item, index) => {
      loadingSteps.push({
        id: index + 1,
        name: item.name,
        loading: false,
        complete: false,
        action: item.action,
        body: item.body,
      })
    })

    return { loadingSteps }
  }

  const onNext = async (data?: Partial<BuildSchema>) => {
    switch (step) {
      case StepNumber.SOCIAL:
        if (data) {
          updateValues({
            username: data.username,
            password: data.password,
            email: data.email,
            scrape: data.scrape,
          })

          if (mode !== "build") {
            router.push(
              getBuildRoute(
                mode,
                StepNumber.PROFILE,
                pathname,
                templateId,
                agentId
              )
            )
          } else if (data.scrape) {
            if (
              data.bio ||
              data.lore ||
              data.postExamples ||
              data.messageExamples
            ) {
              updateValues(data)

              router.replace(
                getBuildRoute(
                  mode,
                  StepNumber.PROFILE,
                  pathname,
                  templateId,
                  agentId
                )
              )

              return
            } else {
              const { loadingSteps: socialLoadingSteps } = createLoadingSteps([
                {
                  name: "X Profile Scraping",
                  action: "scrape",
                  body: {
                    username: data.username,
                  },
                },
              ])

              dispatchLoading({
                type: "SET_LOADING_CONFIG",
                payload: {
                  ...loadingConfig,
                  isLoading: true,
                  isComplete: false,
                  details: {
                    title: LoadingSteps.PREPARING_CHARACTER.title,
                    description: LoadingSteps.PREPARING_CHARACTER.description,
                  },
                  steps: socialLoadingSteps,
                },
              })

              setValues({
                ...templateData,
                ...data,
              })

              router.push(
                getBuildRoute(
                  mode,
                  StepNumber.GENERATING_CHARACTER,
                  pathname,
                  templateId,
                  agentId
                )
              )

              await completeSteps(socialLoadingSteps)
            }
          } else {
            router.push(
              getBuildRoute(
                mode,
                StepNumber.CLONING,
                pathname,
                templateId,
                agentId
              )
            )
          }
        }
        break
      case StepNumber.CLONING:
        if (data) {
          updateValues({
            websites: data.websites,
            twitterAccount: data.twitterAccount,
          })

          const hasWebsites =
            Array.isArray(data.websites) && data.websites.length > 0
          const hasTwitterAccount =
            Array.isArray(data.twitterAccount) && data.twitterAccount.length > 0
          const isScrapedData =
            data.bio || data.lore || data.postExamples || data.messageExamples

          if (isScrapedData) {
            updateValues(data)
            router.replace(
              getBuildRoute(
                mode,
                StepNumber.PROFILE,
                pathname,
                templateId,
                agentId
              )
            )
            return
          } else if (hasWebsites || hasTwitterAccount) {
            router.push(
              getBuildRoute(
                mode,
                StepNumber.GENERATING_CHARACTER,
                pathname,
                templateId,
                agentId
              )
            )

            const { loadingSteps: cloningLoadingSteps } = createLoadingSteps([
              {
                name: hasTwitterAccount
                  ? "Twitter Profile Scraping"
                  : "Website Scraping",
                action: "scrape",
                body: {
                  websites: data.websites,
                  twitterAccount: data.twitterAccount,
                },
              },
            ])

            // Configure loading with scraper type
            dispatchLoading({
              type: "SET_LOADING_CONFIG",
              payload: {
                ...loadingConfig,
                isLoading: true,
                isComplete: false,
                details: {
                  title: LoadingSteps.PREPARING_CHARACTER.title,
                  description: LoadingSteps.PREPARING_CHARACTER.description,
                },
                steps: cloningLoadingSteps,
                // Add loading type for scraper
                loadingType: "scraper",
              },
            })

            // TODO: Remove this once we have real character generation
            setValues({
              ...templateData,
              ...data,
            })

            await completeSteps(cloningLoadingSteps)
          } else {
            // No scraping needed, proceed to profile step
            router.push(
              getBuildRoute(
                mode,
                StepNumber.PROFILE,
                pathname,
                templateId,
                agentId
              )
            )
          }
        }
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
            messageExamples: data.messageExamples,
          })
          router.push(
            getBuildRoute(mode, StepNumber.VOICE, pathname, templateId, agentId)
          )
        }
        break
      case StepNumber.VOICE:
        if (data) {
          updateValues({
            adjectives: data.adjectives,
            knowledge: data.knowledge,
            topics: data.topics,
            styleAll: data.styleAll,
            stylePost: data.stylePost,
            styleChat: data.styleChat,
            template: data.template,
          })
          router.push(
            getBuildRoute(
              mode,
              StepNumber.ADVANCED,
              pathname,
              templateId,
              agentId
            )
          )
        }
        break
      case StepNumber.ADVANCED:
        if (data) {
          updateValues({
            model: data.model,
            suggestedReplies: data.suggestedReplies,
            postRange: data.postRange,
          })
          router.push(
            getBuildRoute(
              mode,
              StepNumber.GENERATING_POSTS,
              pathname,
              templateId,
              agentId
            )
          )

          // Generating Posts
          const { loadingSteps: generatingPostsLoadingSteps } =
            createLoadingSteps([
              {
                name: "Generating Character",
                action: "evaluate-character",
                body: {
                  ...values,
                  ...data,
                },
              },
              {
                name: "Generating Posts",
                action: "evaluate-posts",
              },
            ])

          dispatchLoading({
            type: "SET_LOADING_CONFIG",
            payload: {
              ...loadingConfig,
              isLoading: true,
              isComplete: false,
              details: {
                title: LoadingSteps.GENERATING_POSTS.title,
                description: LoadingSteps.GENERATING_POSTS.description,
              },
              steps: generatingPostsLoadingSteps,
            },
          })

          await completeSteps(generatingPostsLoadingSteps)
        }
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
        router.push(
          getBuildRoute(
            mode,
            StepNumber.SUBSCRIPTION,
            pathname,
            templateId,
            agentId
          )
        )
        break
      case StepNumber.SUBSCRIPTION:
        router.push(
          getBuildRoute(mode, StepNumber.PAYMENT, pathname, templateId, agentId)
        )
        break
      case StepNumber.PAYMENT:
        router.push(
          getBuildRoute(
            mode,
            StepNumber.COMPLETE,
            pathname,
            templateId,
            agentId
          )
        )
        break
      case StepNumber.COMPLETE:
        console.log("Complete")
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
      case StepNumber.CLONING:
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
        setShowModal(true)
        setModalContent({
          title: "Important Reminder",
          header: "Are you sure you want to go back?",
          description:
            "You will lose all progress and have to regenerate posts.",
          buttonText: "Back",
          onButtonClick: () => {
            setShowModal(false)
            router.push(
              getBuildRoute(
                mode,
                StepNumber.PROFILE,
                pathname,
                templateId,
                agentId
              )
            )
          },
        })
        break
      case StepNumber.SUBSCRIPTION:
        console.log("Going back to evaluation")
        break
      case StepNumber.PAYMENT:
        router.push(
          getBuildRoute(
            mode,
            StepNumber.SUBSCRIPTION,
            pathname,
            templateId,
            agentId
          )
        )
        break
      case StepNumber.COMPLETE:
        console.log("Going back to payment")
        break
      default:
        console.log("Invalid step")
    }
  }

  const onRedirect = (step: number) => {
    router.push(getBuildRoute(mode, step, pathname, templateId, agentId))
  }

  const onDeploy = async (evaluation: CharacterEvaluation): Promise<void> => {
    if (evaluation.rejectedPosts.length > 0) {
      // Regenerate evaluation posts
      const revalidationData = await buildAction.onRevalidateCharacter(
        evaluationCharacterId,
        evaluation
      )

      if (revalidationData.status !== HttpStatusCode.OK) {
        toast({
          title: "Evaluation Error",
          description: revalidationData.error,
        })
        return
      }

      setGeneratedPosts(revalidationData.data || [])
    } else {
      router.push(
        getBuildRoute(mode, StepNumber.BUILD, pathname, templateId, agentId)
      )

      // Building Agent
      const { loadingSteps: buildingAgentLoadingSteps } = createLoadingSteps([
        {
          name: "Deploying Agent",
          action: "deploy",
          body: values,
        },
      ])

      dispatchLoading({
        type: "SET_LOADING_CONFIG",
        payload: {
          ...loadingConfig,
          isLoading: true,
          isComplete: false,
          details: {
            title: "Deploying Agent",
            description:
              "You're almost there. Give us a few moments to get your agent up and running.",
          },
          steps: buildingAgentLoadingSteps,
        },
      })

      await completeSteps(buildingAgentLoadingSteps)
    }
  }

  const onPayment = async (plan: "monthly" | "hourly"): Promise<boolean> => {
    try {
      if (!user?.email) {
        toast({
          title: "Payment Error",
          description: "Please login to continue",
        })
        return false
      }

      const response = await buildAction.onPayment(plan, user.email)

      if (response.status !== HttpStatusCode.OK) {
        toast({
          title: "Payment Error",
          description: response.error,
        })
        return false
      }

      if (response.data && response.data === true) {
        toast({
          title: "Payment Success",
          description: response.data,
        })

        router.push(
          getBuildRoute(
            mode,
            StepNumber.COMPLETE,
            pathname,
            templateId,
            agentId
          )
        )
        return true
      } else if (response.data && response.data === false) {
        toast({
          title: "Payment Error",
          description: response.error,
        })
        return false
      }

      throw new Error("Something went wrong")
    } catch (error) {
      toast({
        title: "Payment Error",
        description: error instanceof Error ? error.message : "Unknown error",
      })
      return false
    }
  }

  return {
    step,
    onBack,
    onNext,
    onDeploy,
    values,
    generatedPosts,
    showModal,
    setShowModal,
    modalContent,
    loadingConfig,
    onRedirect,
    onPayment,
  }
}

export default useBuild
