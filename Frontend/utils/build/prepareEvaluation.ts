import { AgentBuildFormData } from "@/context/build/agent-build-provider"
import { EvaluationPost } from "@/types/agent"

const EvaluationPostsExample: EvaluationPost[] = [
  {
    content:
      "Just tried the new AI-powered productivity suite and it's a game changer! Cut my workflow time in half and the interface is super intuitive. Anyone else looking to streamline their digital workspace should definitely check this out. #ProductivityHacks #AITools",
    tone: "enthusiastic",
    purpose: "recommendation",
    styleTechniques: ["personal experience", "call to action"],
  },
  {
    content:
      "The latest climate report is concerning but also highlights opportunities for innovation. Sustainable tech isn't just good for the planet—it's good business. Looking forward to discussing practical solutions at next week's conference. What green technologies are you most excited about?",
    tone: "thoughtful",
    purpose: "thought leadership",
    styleTechniques: ["informative", "question prompt"],
  },
  {
    content:
      "Unpopular opinion: remote work isn't just a pandemic trend, it's the future of work. Companies that adapt to distributed teams now will have access to global talent pools and higher employee satisfaction. Been fully remote for 3 years and productivity has never been better.",
    tone: "assertive",
    purpose: "perspective sharing",
    styleTechniques: ["contrarian view", "personal anecdote"],
  },
  {
    content:
      "Quick coding tip: I've been using this VS Code extension that automatically refactors legacy code patterns. Saved me hours of tedious work this week! Link in replies for anyone interested. #DevTools #CodingTips",
    tone: "helpful",
    purpose: "educational",
    styleTechniques: ["concise", "actionable advice"],
  },
]

export async function prepareEvaluation(
  buildData: AgentBuildFormData
): Promise<{
  data: EvaluationPost[]
  error: string | null
}> {
  console.log("prepareEvaluation")
  console.log(buildData)

  try {
    const result = await new Promise<EvaluationPost[]>((resolve) => {
      setTimeout(() => {
        resolve(EvaluationPostsExample)
      }, 1000)
    })

    return { data: result, error: null }
  } catch (error) {
    console.error(error)
    return { data: [], error: "Error preparing evaluation" }
  }
}
