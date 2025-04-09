import { AgentBuildFormData } from "@/context/build/agent-build-provider"
import { CharacterEvaluation, EvaluationPost } from "@/types/agent"

const EvaluationPostsExampleTwo: EvaluationPost[] = [
  {
    content:
      "Our team has implemented the latest AI-powered productivity suite with remarkable results. We've observed a 50% reduction in processing time and significantly improved workflow efficiency. I recommend evaluating this solution for organizations seeking to optimize their digital operations. #EnterpriseEfficiency #AIImplementation",
    tone: "professional",
    purpose: "recommendation",
    styleTechniques: ["data-driven", "business value proposition"],
  },
  {
    content:
      "The Q3 climate impact assessment presents both challenges and strategic opportunities for the tech sector. Sustainable innovation is increasingly becoming a competitive advantage. I'll be presenting our research on market-viable green technologies at the Industry Leadership Summit next week. What sustainable initiatives is your organization prioritizing?",
    tone: "analytical",
    purpose: "thought leadership",
    styleTechniques: ["research-based", "strategic questioning"],
  },
  {
    content:
      "Based on our three-year distributed workforce study, remote work models demonstrate clear advantages in talent acquisition and retention. Organizations that implement robust remote collaboration frameworks now will gain significant competitive advantages in human capital. Our productivity metrics have shown consistent improvement across all distributed teams.",
    tone: "authoritative",
    purpose: "perspective sharing",
    styleTechniques: ["evidence-based", "strategic insight"],
  },
  {
    content:
      "Technical recommendation: Our development team has implemented an automated refactoring extension for legacy code bases that has reduced technical debt by approximately 35%. The ROI has been substantial in terms of development velocity. I'd be pleased to share implementation documentation with interested colleagues. #TechnicalLeadership #EngineeringExcellence",
    tone: "informative",
    purpose: "educational",
    styleTechniques: ["technical expertise", "measurable outcomes"],
  },
]

export async function evaluatePost(
  evaluation: CharacterEvaluation,
  buildData: AgentBuildFormData
): Promise<{
  data: EvaluationPost[]
  error: string | null
}> {
  console.log("evaluatePost")
  console.log(evaluation)

  console.log("buildData")
  console.log(buildData)

  try {
    const result = await new Promise<EvaluationPost[]>((resolve) => {
      setTimeout(() => {
        resolve(EvaluationPostsExampleTwo)
      }, 1000)
    })

    return { data: result, error: null }
  } catch (error) {
    console.error(error)
    return { data: [], error: "Error evaluating posts" }
  }
}
