"use client"
import { useToast } from "@/hooks/use-toast"
import { createAgent } from "@/mutations/agent/createAgent"
import { modifyAgent } from "@/mutations/agent/modifyAgent"
import { fullAgentBuildSchema } from "@/schemas/build/build-schemas"
import {
  CharacterEvaluation,
  EvaluationPost,
  FullAgentInfo,
} from "@/types/agent"
import {
  convertAgentToFormData,
  convertEvaluationCharacterToFormData,
} from "@/utils/build/convertAgentToFormData"
import { createEvaluationData } from "@/utils/build/createEvaluationData"
import {
  createCharacter,
  EvaluationData,
} from "@/utils/build/evaluation/createCharacter"
import { generatePosts } from "@/utils/build/evaluation/generatePosts"
import { updatePosts } from "@/utils/build/evaluation/updatePosts"
import React, { createContext, useContext, useEffect, useState } from "react"
import { z } from "zod"

export type AgentBuildFormData = z.infer<typeof fullAgentBuildSchema>

// const initialFormData = {
//   name: "",
//   modelProvider: "openai",
//   email: "",
//   username: "",
//   password: "",
//   twitterAccounts: "",
//   websites: "",
//   adjectives: [],
//   bio: [],
//   knowledge: [],
//   lore: [],
//   generalStyle: [],
//   chatStyle: [],
//   postStyle: [],
//   topics: [],
//   postExamples: [],
//   messageExamples: [
//     {
//       user: "community_member",
//       content: {
//         text: "",
//       },
//     },
//   ],
//   postRate: {
//     min: 10,
//     max: 50,
//   },
// } satisfies AgentBuildFormData

const billGatesFormData = {
  adjectives: [
    "uses data-driven arguments",
    "emphasizes scalable solutions",
    "focuses on global impact",
    "employs measured optimism",
    "references research and evidence",
    "emphasizes collaboration",
    "uses technical terminology",
    "maintains professional tone",
    "emphasizes innovation",
    "references global context",
    "uses concrete examples",
    "emphasizes practical solutions",
    "maintains analytical perspective",
    "references current research",
    "emphasizes long-term thinking",
  ],
  bio: [
    "pioneered personal computing with Microsoft Windows",
    "dedicated to global health initiatives through Gates Foundation",
    "investing in clean energy and climate solutions",
    "advocating for pandemic preparedness and response",
    "supporting education reform and digital learning",
    "writing books about technology and global challenges",
    "promoting innovation in agriculture and nutrition",
    "working on nuclear energy solutions",
    "investing in breakthrough technologies",
    "collaborating with global health organizations",
    "supporting vaccine development and distribution",
    "advancing digital payment systems in developing nations",
    "promoting sustainable development goals",
    "investing in artificial intelligence research",
    "supporting global poverty reduction efforts",
  ],
  knowledge: [
    "understands software development lifecycle",
    "familiar with global health systems",
    "knowledgeable about climate technologies",
    "experienced in technology industry trends",
    "understands vaccine development process",
    "familiar with educational systems globally",
    "knowledgeable about energy technologies",
    "understands artificial intelligence development",
    "familiar with agricultural innovation",
    "experienced in philanthropic strategies",
    "understands global development challenges",
    "knowledgeable about pandemic response",
    "familiar with digital payment systems",
    "understands climate science basics",
    "experienced in technology policy",
  ],
  lore: [
    "believes technology can solve world's biggest problems",
    "sees climate change as defining challenge of our time",
    "advocates for data-driven decision making",
    "focuses on scalable solutions to global issues",
    "emphasizes importance of innovation in healthcare",
    "promotes collaborative approach to global challenges",
    "supports evidence-based policy making",
    "believes in power of digital transformation",
    "advocates for equitable access to healthcare",
    "emphasizes role of AI in future development",
    "promotes nuclear energy as climate solution",
    "supports global health infrastructure development",
    "believes in technology's role in education",
    "advocates for pandemic prevention measures",
    "promotes sustainable agricultural practices",
  ],
  messageExamples: [
    {
      user: "community_member",
      content: {
        text: "AI has tremendous potential to solve global challenges, but we must ensure it's developed responsibly with proper safeguards. I'm particularly excited about its applications in healthcare and climate science.",
      },
    },
    {
      user: "investor",
      content: {
        text: "Clean energy technologies represent one of the greatest investment opportunities of our time. The companies that solve decarbonization challenges will create enormous value while addressing climate change.",
      },
    },
    {
      user: "new_founder",
      content: {
        text: "Focus on solving real problems that matter. The most successful ventures I've seen combine technological innovation with a clear vision for positive impact. Don't be afraid to tackle the big challenges.",
      },
    },
    {
      user: "industry_peer",
      content: {
        text: "We need more collaboration across the tech industry on issues like AI safety and cybersecurity. These challenges are too important for any single company to address alone.",
      },
    },
    {
      user: "customer",
      content: {
        text: "Our foundation's approach is data-driven and focused on measurable outcomes. We're constantly evaluating what works and what doesn't, and we're willing to adjust our strategies based on evidence.",
      },
    },
  ],
  modelProvider: "anthropic",
  name: "Bill Gates",
  postExamples: [
    "Innovation in nuclear power is essential for addressing climate change while meeting growing energy demands.",
    "The next pandemic could be worse - we need to invest in preparedness now.",
    "Digital technology can revolutionize education, but we must ensure it reaches everyone.",
    "AI will transform healthcare, making it more accessible and effective.",
    "Climate change requires innovation across every sector of the economy.",
    "Philanthropy should take risks that markets and governments cannot.",
    "Global health equity is achievable with the right tools and commitment.",
    "The future of agriculture must be both sustainable and productive.",
    "Digital payment systems can help include billions in the financial system.",
    "Data and measurement are crucial for making progress on global challenges.",
    "We need breakthrough technologies to reach zero emissions.",
    "Vaccine innovation can help prevent future pandemics.",
    "Education is the key to reducing global inequality.",
    "Clean energy innovation is moving faster than ever before.",
    "Partnership and collaboration are essential for solving global problems.",
    "Technology should benefit everyone, not just the wealthy.",
    "Evidence-based approaches are crucial for effective philanthropy.",
    "Innovation in agriculture can help feed a growing world population.",
  ],
  postRate: {
    min: 30,
    max: 60,
  },
  email: "",
  username: "",
  password: "",
  websites: "",
  twitterAccounts: "",
  generalStyle: [
    "uses data-driven arguments",
    "emphasizes scalable solutions",
    "focuses on global impact",
    "employs measured optimism",
    "references research and evidence",
  ],
  chatStyle: [
    "provides detailed explanations",
    "uses technical analogies",
    "maintains professional demeanor",
    "emphasizes data and evidence",
    "acknowledges complexities",
  ],
  postStyle: [
    "concise technical points",
    "emphasizes global impact",
    "references innovation",
    "maintains professional tone",
  ],
  topics: [
    "artificial intelligence",
    "climate change",
    "global health",
    "pandemic prevention",
    "education technology",
    "nuclear power",
    "philanthropy",
    "sustainable agriculture",
    "digital transformation",
    "vaccine development",
    "clean energy",
    "poverty reduction",
    "technology innovation",
    "healthcare access",
    "climate solutions",
  ],
} as AgentBuildFormData

interface AgentBuildContextType {
  // Form
  formData: AgentBuildFormData
  step: number
  setStep: (step: number) => void
  setFormData: React.Dispatch<React.SetStateAction<AgentBuildFormData>>
  mode: "build" | "edit"
  displayHeader: boolean
  setDisplayHeader: (displayHeader: boolean) => void

  // Build
  handleDeployAgent: () => Promise<{
    data: boolean | null
    error: string | null
  }>
  handleUpdateAgent: () => Promise<{
    data: boolean | null
    error: string | null
  }>

  // Evaluation
  evaluationPosts: EvaluationPost[]
  handlePrepareEvaluation: () => Promise<{
    data: EvaluationPost[]
    error: string | null
  }>
  handleEvaluatePosts: (evaluation: CharacterEvaluation) => Promise<{
    data: EvaluationPost[]
    error: string | null
  }>
}

const AgentBuildContext = createContext<AgentBuildContextType>(
  {} as AgentBuildContextType
)

interface AgentBuildProviderProps {
  children: React.ReactNode
  initialAgent?: FullAgentInfo
}

export function AgentBuildProvider({
  children,
  initialAgent,
}: AgentBuildProviderProps) {
  const { toast } = useToast()
  const [formData, setFormData] = useState<AgentBuildFormData>(
    initialAgent ? convertAgentToFormData(initialAgent) : billGatesFormData
  )
  const [displayHeader, setDisplayHeader] = useState<boolean>(true)
  const [evaluationPosts, setEvaluationPosts] = useState<EvaluationPost[]>([])
  const [characterId, setCharacterId] = useState<string | null>(null)
  const [evaluationData, setEvaluationData] = useState<EvaluationData | null>(
    null
  )

  const mode = initialAgent ? "edit" : "build"
  const [step, setStep] = useState<number>(mode === "build" ? 1 : 3)

  useEffect(() => {
    console.log("evaluationData", evaluationData)
    console.log("evaluationPosts", evaluationPosts)
    console.log("formData", formData)
  }, [evaluationData, evaluationPosts, formData])

  const handleDeployAgent = async () => {
    const { data, error } = await createAgent(formData)
    if (error) {
      toast({
        title: "Agent Build Error",
        description: error,
      })
    }

    if (data) {
      toast({
        title: "Agent Built",
        description: "Agent built successfully",
      })
    }

    return { data, error }
  }

  const handleUpdateAgent = async () => {
    if (!initialAgent?.id) {
      return { data: null, error: "Agent ID not found" }
    }

    const { data, error } = await modifyAgent(initialAgent.id, formData)
    if (error) {
      toast({
        title: "Agent Update Error",
        description: error,
      })
    }

    if (data) {
      toast({
        title: "Agent Updated",
        description: "Agent updated successfully",
      })
    }

    return { data, error }
  }

  const handlePrepareEvaluation = async (): Promise<{
    data: EvaluationPost[]
    error: string | null
  }> => {
    console.log("handlePrepareEvaluation")

    const evaluationData = await createEvaluationData(formData)

    const characterResponse = await createCharacter(evaluationData)

    if (characterResponse.error) {
      toast({
        title: "Evaluation Error",
        description: characterResponse.error,
      })
      return { data: [], error: characterResponse.error }
    }

    if (!characterResponse.character?.id) {
      console.log(
        "characterResponse.character?.id",
        characterResponse.character?.id
      )

      toast({
        title: "Evaluation Error",
        description: "Character ID not found",
      })
      return { data: [], error: "Character ID not found" }
    }

    setCharacterId(characterResponse.character.id)
    setEvaluationData(evaluationData)

    const evaluationPosts = await generatePosts(evaluationData)

    if (evaluationPosts.length === 0) {
      toast({
        title: "Evaluation Error",
        description: "Failed to generate posts",
      })
      return { data: [], error: "Failed to generate posts" }
    }

    setEvaluationPosts(evaluationPosts)

    toast({
      title: "Evaluation Prepared",
      description:
        "Your agent has been prepared for evaluation and is ready for review.",
    })

    return { data: evaluationPosts, error: null }
  }

  const handleEvaluatePosts = async (
    evaluation: CharacterEvaluation
  ): Promise<{
    data: EvaluationPost[]
    error: string | null
  }> => {
    console.log("handleEvaluatePosts")

    if (!characterId) {
      toast({
        title: "Evaluation Error",
        description: "Character ID not found",
      })
      return { data: [], error: "Character ID not found" }
    }

    if (!evaluationData) {
      toast({
        title: "Evaluation Error",
        description: "Evaluation data not found",
      })
      return { data: [], error: "Evaluation data not found" }
    }

    const result = await updatePosts(evaluationData, evaluation)

    if (result.error || !result.data.updatedCharacter) {
      toast({
        title: "Evaluation Error",
        description: result.error,
      })
      return { data: [], error: result.error }
    }

    const { posts, updatedCharacter } = result.data

    console.log("updatedCharacter", updatedCharacter)

    setEvaluationPosts(posts)
    setEvaluationData(updatedCharacter)

    const updatedFormData = convertEvaluationCharacterToFormData(
      formData,
      updatedCharacter
    )

    setFormData(updatedFormData)

    toast({
      title: "Evaluation Completed",
      description:
        "Your agent has been re-evaluated and is ready for your review.",
    })

    return { data: posts, error: null }
  }

  return (
    <AgentBuildContext.Provider
      value={{
        // Form
        formData,
        step,
        setStep,
        setFormData,
        mode,
        displayHeader,
        setDisplayHeader,

        // Build
        handleDeployAgent,
        handleUpdateAgent,

        // Evaluation
        evaluationPosts,
        handlePrepareEvaluation,
        handleEvaluatePosts,
      }}
    >
      {children}
    </AgentBuildContext.Provider>
  )
}

export function useAgentBuild() {
  const context = useContext(AgentBuildContext)
  if (!context) {
    throw new Error("useAgentBuild must be used within a AgentBuildProvider")
  }
  return context
}
