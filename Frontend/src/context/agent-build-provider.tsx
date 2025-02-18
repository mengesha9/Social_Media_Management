"use client"

import { Model } from "@/lib/types/agent"
import { toast } from "@/hooks/use-toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { Template } from "@/lib/types/template"
import {
  createContext,
  useContext,
  ReactNode,
  useState,
  Dispatch,
  SetStateAction,
  useEffect,
} from "react"
import { useForm, UseFormReturn } from "react-hook-form"
import * as z from "zod"
import transformToCharacterSchema from "@/lib/utils/build/transformToCharacterSchema"
import useUser from "@/hooks/use-user"
import { useRouter, useSearchParams } from "next/navigation"
import { createClient } from "@/lib/utils/supabase/client"

const EXAMPLE_POSTS = [
  {
    content: "A simple guide to testing and development processes.",
    tone: "Generic",
    purpose: "To provide a clear overview of testing processes.",
    styleTechniques: [
      "My posts will be clear and concise.",
      "I'll keep my posts organized and easy to read.",
    ],
  },
  {
    content:
      "Exploring the benefits of experimentation in software development.",
    tone: "Neutral",
    purpose: "To discuss the advantages of experimentation in development.",
    styleTechniques: [
      "My posts will be clear and concise.",
      "I'll keep my posts organized and easy to read.",
    ],
  },
  {
    content: "Testing the limits of a new development tool.",
    tone: "Testy",
    purpose: "To evaluate the effectiveness of a new tool.",
    styleTechniques: [
      "My posts will be clear and concise.",
      "I'll keep my posts organized and easy to read.",
    ],
  },
  {
    content: "An overview of the development process for a typical project.",
    tone: "Generic",
    purpose: "To explain the general steps involved in development.",
    styleTechniques: [
      "My posts will be clear and concise.",
      "I'll keep my posts organized and easy to read.",
    ],
  },
  {
    content: "The importance of experimentation in the testing process.",
    tone: "Neutral",
    purpose: "To highlight the role of experimentation in testing.",
    styleTechniques: [
      "My posts will be clear and concise.",
      "I'll keep my posts organized and easy to read.",
    ],
  },
  {
    content: "A comparative analysis of different testing methods.",
    tone: "Testy",
    purpose: "To compare and contrast different testing approaches.",
    styleTechniques: [
      "My posts will be clear and concise.",
      "I'll keep my posts organized and easy to read.",
    ],
  },
]

type ExamplePost = {
  content: string
  tone: string
  purpose: string
  styleTechniques: string[]
}

export const authSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
  email: z.string().min(1, "Email is required").email("Invalid email address"),
})

export const dataSchema = z.object({
  linkedInURL: z.string().optional(),
  websiteURL: z.string().optional(),
})

export const profileSchema = z.object({
  name: z.string().min(1, "Name is required"),
  bio: z.array(z.string()).min(1, "Bio is required"),
  system: z.string().min(1, "System is required"),
  lore: z.array(z.string()).min(1, "Lore is required"),
  postExamples: z.array(z.string()).min(1, "Post examples are required"),
})

export const voiceSchema = z.object({
  adjectives: z.array(z.string()).min(1, "Adjectives are required"),
  knowledge: z.array(z.string()).min(1, "Knowledge is required"),
  topics: z.array(z.string()).min(1, "Topics are required"),
  style: z.array(z.string()).min(1, "Style is required"),
  template: z.boolean(),
  terms: z.boolean().refine((data) => data === true, {
    message: "You must agree to the terms and conditions",
  }),
})

export const advancedSchema = z.object({
  model: z.nativeEnum(Model),
  suggestedReplies: z.boolean(),
  postRange: z.object({
    min: z.number().min(1).max(100),
    max: z.number().min(1).max(100),
  }),
})
const agentBuildSchema = z.object({
  ...authSchema.shape,
  isAuthenticated: z.boolean().refine((data) => data === true, {
    message: "You must authenticate your account",
  }),
  ...dataSchema.shape,
  ...profileSchema.shape,
  ...voiceSchema.shape,
  ...advancedSchema.shape,
})

export type AgentBuildSchema = z.infer<typeof agentBuildSchema>

export const evaluationArraySchema = z.object({
  posts: z.array(
    z.object({
      postId: z.number(),
      postContent: z.string(),
      status: z.enum(["pending", "accepted", "declined"]),
      metaData: z.array(z.string()),
      evaluationPrompt: z.string(),
      tone: z.string().optional(),
      purpose: z.string().optional(),
      styleTechniques: z.array(z.string()).optional(),
    })
  ),
})

const agentBuildFormDefaultValues = {
  username: "",
  password: "",
  email: "",
  isAuthenticated: false,
  linkedInURL: "",
  websiteURL: "",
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
  suggestedReplies: false,
  postRange: {
    min: 20,
    max: 80,
  },
}

interface AgentBuildContextType {
  mode: "build" | "edit"
  progress: number
  buildStep: number
  setBuildStep: (step: number) => void
  incompleteFields: number[] // represents if step 1,2,3,4 is done by index
  form: UseFormReturn<AgentBuildSchema>
  onSubmit: (values: AgentBuildSchema) => void
  setTriedSubmit: Dispatch<SetStateAction<boolean>>
  isLoadingPosts: boolean
  loadingProgress: number
  loadingStatus: string
  evaluationPosts: ExamplePost[]
  approvedPosts: number[]
  rejectedPostsVisible: Set<number>
  postFeedback: {
    [key: number]: {
      metadata: string[]
      feedback: string
    }
  }
  setPostFeedback: Dispatch<
    SetStateAction<{
      [key: number]: {
        metadata: string[]
        feedback: string
      }
    }>
  >
  onApprovePost: (index: number) => void
  onRejectPost: (index: number) => void
  onApproveEvaluation: () => void
}

const AgentBuildContext = createContext<AgentBuildContextType | null>(null)

const fieldsInConnect = [
  "username",
  "password",
  "email",
  "linkedInURL",
  "websiteURL",
  "isAuthenticated",
]
const fieldsInProfile = ["name", "bio", "system", "lore", "postExamples"]
const fieldsInVoice = [
  "adjectives",
  "knowledge",
  "topics",
  "style",
  "template",
  "terms",
]
const fieldsInAdvanced = ["model", "suggestedReplies", "postRange"]

const getTemplatesFromCache = (): Template[] => {
  const cached = localStorage.getItem("templateCache")
  return cached ? JSON.parse(cached).data : []
}

export function AgentBuildProvider({
  children,
  mode,
  agentDefaultValues,
  agentId,
}: {
  children: ReactNode
  mode: "build" | "edit"
  agentDefaultValues?: AgentBuildSchema
  agentId?: string
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const templateId = searchParams.get("templateId")
  const supabase = createClient()
  const [progress, setProgress] = useState(20)
  const [buildStep, setBuildStep] = useState(1)
  const [incompleteFields, setIncompleteFields] = useState<number[]>([
    0, 0, 0, 0,
  ])
  const [triedSubmit, setTriedSubmit] = useState(false)
  const [isLoadingPosts, setIsLoadingPosts] = useState(false)
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [loadingStatus, setLoadingStatus] = useState("")
  const [isRegenerating, setIsRegenerating] = useState(false)
  const [evaluationPosts, setEvaluationPosts] =
    useState<ExamplePost[]>(EXAMPLE_POSTS)
  const [approvedPosts, setApprovedPosts] = useState<number[]>([])
  const [rejectedPostsVisible, setRejectedPostsVisible] = useState<Set<number>>(
    new Set()
  )
  const [postFeedback, setPostFeedback] = useState<{
    [key: number]: {
      metadata: string[]
      feedback: string
    }
  }>({})
  const { user } = useUser()

  const form = useForm<AgentBuildSchema>({
    resolver: zodResolver(agentBuildSchema),
    defaultValues: agentDefaultValues || agentBuildFormDefaultValues,
  })

  // useEffect(() => {
  //   const initializeFromTemplate = () => {
  //     if (!templateId) return

  //     try {
  //       // const templates = getTemplatesFromCache()
  //       // const template = templates.find((t) => t.id === templateId)

  //       // if (!template) {
  //       //   throw new Error("Template not found in cache")
  //       // }

  //       const formValues = {
  //         ...agentBuildFormDefaultValues,
  //         name: template.character?.name || "",
  //         bio: template.character?.bio || [],
  //         system: template.character?.system || "",
  //         lore: template.character?.lore || [],
  //         postExamples: template.character?.postExamples || [],
  //         adjectives: template.character?.adjectives || [],
  //         topics: template.character?.topics || [],
  //         style: template.character?.style?.all || [],
  //         knowledge: template.character?.knowledge || [],
  //       }

  //       // Reset form with template values
  //       form.reset(formValues)
  //     } catch (error) {
  //       console.error("Error loading template:", error)
  //       toast({
  //         title: "Error",
  //         description: "Failed to load template data",
  //         variant: "destructive",
  //       })
  //     }
  //   }

  //   initializeFromTemplate()
  // }, [templateId, form])

  useEffect(() => {
    if (!triedSubmit) return
    let incompleteFields = [0, 0, 0, 0]

    for (const key in form.formState.errors) {
      if (fieldsInConnect.includes(key)) {
        incompleteFields[0]++
      }
      if (fieldsInProfile.includes(key)) {
        incompleteFields[1]++
      }
      if (fieldsInVoice.includes(key)) {
        incompleteFields[2]++
      }
      if (fieldsInAdvanced.includes(key)) {
        incompleteFields[3]++
      }
    }

    setIncompleteFields(incompleteFields)
  }, [triedSubmit, Object.keys(form.formState.errors).length])

  const onSubmit = async (values: AgentBuildSchema) => {
    try {
      if (mode === "edit" && !form.formState.isDirty) {
        return
      }
      // if (!form.formState.isDirty && evaluationPosts.length > 0) {
      if (evaluationPosts.length > 0) {
        setBuildStep(5)
        return
      }
      form.reset(values)
      setIsLoadingPosts(true)
      const formData = {
        background: {
          linkedIn: values.linkedInURL,
        },
        profile: {
          name: values.name,
          bio: values.bio,
          system: values.system,
          lore: values.lore,
          postExamples: values.postExamples,
        },
        voice: {
          adjectives: values.adjectives,
          topics: values.topics,
          style: values.style,
        },
        advance: {
          model: values.model,
        },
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
      await new Promise((resolve) => setTimeout(resolve, 2000))
      setLoadingProgress(100)
      setLoadingStatus("Posts generated successfully!")
      setEvaluationPosts(posts)
      setApprovedPosts([])
      setRejectedPostsVisible(new Set())
      setPostFeedback({})
      setTimeout(() => {
        setIsLoadingPosts(false)
        setBuildStep(5)
      }, 500)
    } catch (error) {
      console.error("Evaluation error:", error)
      // setIsEvalError(true)
      setIsLoadingPosts(false)
      toast({
        title: "Evaluation Error",
        description: "Failed to evaluate character. Please try again.",
        variant: "destructive",
      })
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

  const onApproveEvaluation = async () => {
    const values: z.infer<typeof evaluationArraySchema> = {
      posts: evaluationPosts.map((post, index) => ({
        postId: index,
        postContent: post.content,
        status: approvedPosts.includes(index)
          ? ("accepted" as const)
          : rejectedPostsVisible.has(index)
            ? ("declined" as const)
            : ("pending" as const),
        metaData: postFeedback[index]?.metadata || [],
        evaluationPrompt: postFeedback[index]?.feedback || "",
        tone: post.tone,
        purpose: post.purpose,
        styleTechniques: post.styleTechniques || [],
      })),
    }
    const acceptedPosts = values.posts.filter(
      (post) => post.status === "accepted"
    )
    const rejectedPosts = values.posts.filter(
      (post) => post.status === "declined"
    )
    const improvements = rejectedPosts.map((post) => ({
      post: evaluationPosts.find(
        (p: ExamplePost) => p.content === post.postContent
      ),
      metadata: post.metaData,
      feedback: post.evaluationPrompt,
    }))
    try {
      // If there are rejected posts, regenerate the character
      if (rejectedPosts.length > 0) {
        setIsRegenerating(true)
        setIsLoadingPosts(true)
        const values = form.getValues()
        // Validate that all required data exists
        if (
          !values.linkedInURL ||
          !values.name ||
          !values.bio ||
          !values.system ||
          !values.lore ||
          !values.postExamples ||
          !values.adjectives ||
          !values.knowledge ||
          !values.topics ||
          !values.style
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
        const characterData = transformToCharacterSchema(values)

        const characterId =
          characterData.name.toLowerCase().replace(/\s+/g, "-") ||
          "unnamed-agent"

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
          template: values.template || false,
          terms: values.terms || false,
        }

        const transformedProfileData = {
          name: updatedCharacter.name || "",
          bio: updatedCharacter.bio || [],
          system: updatedCharacter.system || "",
          lore: updatedCharacter.lore || [],
          postExamples: updatedCharacter.postExamples || [],
        }

        // Update the local state with the transformed data
        // updateState("profileData", {
        //   isComplete: true,
        //   data: transformedProfileData,
        // })
        // updateState("voiceData", {
        //   isComplete: true,
        //   data: transformedVoiceData,
        // })
        // updateState("advanceData", {
        //   isComplete: true,
        //   data: {
        //     ...advanceData.data,
        //     model:
        //       updatedCharacter.settings?.voice?.model || advanceData.data.model,
        //   },
        // })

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
        // setIsEvalError(false)
        setIsRegenerating(false)
      } else {
        // All posts were approved, proceed with agent deployment
        if (mode === "edit") {
          // In modify mode, call the UpdateOrStartUserAgent endpoint
          const values = form.getValues()
          const apiConfig = transformToCharacterSchema(values)

          console.log("Final data being sent to update routes: ", apiConfig)

          try {
            const updateResponse = await fetch(
              `http://localhost:8080/user/agent/${agentId}`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-User-ID": user?.id || "",
                },
                body: JSON.stringify(apiConfig),
              }
            )

            if (!updateResponse.ok) {
              
              const json = await updateResponse.json()
              console.log(json)
              console.log(updateResponse.statusText)
              
              throw new Error("Failed to update and start agent")
            }

            toast({
              title: "Agent Updated",
              description:
                "Your agent has been updated and started successfully.",
            })
            router.push("/dashboard/ai-agents")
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
          }
        } else {
          // In build mode, proceed with normal agent creation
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
          // const hasPaid = localStorage.getItem("hasPaid") === "true"
          // if (!hasPaid) {
          //   setIsPendingPayment(true)
          //   return
          // }

          const values = form.getValues()
          const characterData = transformToCharacterSchema(values)

          console.log("Final data being sent: ", characterData)

          const response = await fetch(
            "http://localhost:8080/user/agent/create",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-User-ID": user?.id || "",
              },
              body: JSON.stringify(characterData),
            }
          )

          if (!response.ok) {
            throw new Error("Failed to create agent")
          }

          const result = await response.json()

          if (result.success) {
            toast({
              title: "Agent Created",
              description: `Successfully created agent with ID: ${result.agentId}`,
            })
            router.push("/dashboard/ai-agents")
          } else {
            console.error("Error creating agent:", result)
            toast({
              title: "Error Creating Agent",
              description: "Failed to create agent. Please try again.",
              variant: "destructive",
            })
          }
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

  return (
    <AgentBuildContext.Provider
      value={{
        form,
        mode,
        progress,
        incompleteFields,
        buildStep,
        setBuildStep,
        onSubmit,
        setTriedSubmit,
        isLoadingPosts,
        loadingProgress,
        loadingStatus,
        evaluationPosts,
        approvedPosts,
        rejectedPostsVisible,
        postFeedback,
        setPostFeedback,
        onApprovePost,
        onRejectPost,
        onApproveEvaluation,
      }}
    >
      {children}
    </AgentBuildContext.Provider>
  )
}

// Create and export the hook
export function useAgentBuildForm() {
  const context = useContext(AgentBuildContext)

  if (!context) {
    throw new Error(
      "useAgentBuildForm must be used within an AgentBuildProvider"
    )
  }

  return context
}
