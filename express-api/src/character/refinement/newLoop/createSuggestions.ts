import Together from "together-ai";
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";
import z from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { EvaluationResult } from "./evaluationMetrics";

const togetherKey = process.env.TOGETHER_API_KEY;

if (!togetherKey) {
  console.error("TOGETHER_API_KEY is not set");
  process.exit(1);
}
const together = new Together({
  apiKey: togetherKey,
});

const refinementSuggestionSchema = z.array(
  z.object({
    field: z.string(),
    currentValue: z.any(),
    suggestedChange: z.string(),
    reasoning: z.string(),
    priority: z.enum(["high", "medium", "low"]),
  })
);

const jsonSchema = zodToJsonSchema(refinementSuggestionSchema, {
  target: "openAi",
});

export type RefinementSuggestion = {
  field: keyof TargetCharacterAttributes;
  currentValue: any;
  suggestedChange: string;
  reasoning: string;
  priority: "high" | "medium" | "low";
};

type DroppedAdjectives = Omit<TargetCharacterAttributes, "adjectives">;

// Overloaded function signatures
export default async function createSuggestions(
  initTweets: Record<string, string[]>,
  realTweets: string[],
  characterFile: TargetCharacterAttributes,
  evaluation: EvaluationResult
): Promise<RefinementSuggestion[]>;
export default async function createSuggestions(
  initTweets: Record<string, string[]>,
  realTweets: string[],
  characterFile: TargetCharacterAttributes,
  cosine: {
    byAdjective: {
      average: number;
      invidial: Record<string, number>;
    };
    overall: number;
  }
): Promise<RefinementSuggestion[]>;
export default async function createSuggestions(
  initTweets: Record<string, string[]>,
  realTweets: string[],
  characterFile: TargetCharacterAttributes,
  evaluationOrCosine:
    | EvaluationResult
    | {
        byAdjective: {
          average: number;
          invidial: Record<string, number>;
        };
        overall: number;
      }
) {
  const droppedAdjectives = {
    bio: characterFile.bio,
    lore: characterFile.lore,
    postExamples: characterFile.postExamples,
    messageExamples: characterFile.messageExamples,
    style: characterFile.style,
    knowledge: characterFile.knowledge,
    topics: characterFile.topics,
    system: characterFile.system,
  } as DroppedAdjectives;

  // Check if we have comprehensive evaluation or just cosine
  const isComprehensiveEvaluation = "metrics" in evaluationOrCosine;

  let evaluationSection = "";

  if (isComprehensiveEvaluation) {
    const evaluation = evaluationOrCosine as EvaluationResult;
    evaluationSection = `
  COMPREHENSIVE EVALUATION RESULTS:
  - Overall Score: ${evaluation.overallScore.toFixed(4)} (weighted average of all metrics)
  
  INDIVIDUAL METRICS:
  ${evaluation.metrics
    .map(
      (metric) => `
  ${metric.name}: ${metric.score.toFixed(4)}
  ${metric.insights ? metric.insights.map((insight) => `  - ${insight}`).join("\n") : ""}
  `
    )
    .join("\n")}
  
  KEY RECOMMENDATIONS:
  ${evaluation.recommendations.map((rec) => `- ${rec}`).join("\n")}
  `;
  } else {
    const cosine = evaluationOrCosine;
    evaluationSection = `
  This similarity analysis is based on ALL generated tweets and ALL real tweets.
  SIMILARITY ANALYSIS:
  - Total cosine similarity: ${cosine.overall.toFixed(4)}
  
  This similarity analysis is based on comparing tweets generated based off certain adjectives compared to real tweets that represent or demonstrate the given adjective. An average is also given across all adjectives.
  SIMILARITY ANALYSIS BY ADJECTIVE:
  - Average cosine similarity across all adjectives: ${cosine.byAdjective.average.toFixed(4)}
  ${Object.entries(cosine.byAdjective.invidial)
    .map(
      ([adjective, similarity]) => `- ${adjective}: ${similarity.toFixed(4)}`
    )
    .join("\n")}
  `;
  }

  const prompt = `
  You are a specialized AI assistant tasked with improving the authenticity of generated Twitter content.
  
  I'm providing you with:
  1. A character file that defines how to generate tweets
  2. ${isComprehensiveEvaluation ? "Comprehensive evaluation results" : "Similarity analysis"} between real tweets and tweets generated using this character file
  3. Sample real tweets and generated tweets
  
  CHARACTER FILE:
  ${JSON.stringify(droppedAdjectives, null, 2)}
  
  ${evaluationSection}
  
  SAMPLE REAL TWEETS (${realTweets.slice(0, 30).length}):
  ${realTweets
    .slice(0, 30)
    .map((tweet) => `- ${tweet}`)
    .join("\n")}
  
  SAMPLE GENERATED TWEETS (${Object.values(initTweets).flat().slice(0, 30).length}):
  ${Object.values(initTweets)
    .flat()
    .slice(0, 30)
    .map((tweet) => `- ${tweet}`)
    .join("\n")}
  
  TASK:
  Analyze the differences between real and generated tweets, then provide specific suggestions to modify the character file to make generated tweets more similar to real ones.

  You may not make any suggestions about what adjectives to use, or that adjectives should be changed.


  For each suggestion: 
  1. Specify which field in the character file should be modified 
  2. Explain the current issue
  3. Provide the exact suggested change
  4. Explain your reasoning
  5. Assign priority (high/medium/low)
  
  Focus on the most impactful changes first. Be precise and provide concrete examples where possible.`;

  const response = await together.chat.completions.create({
    model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
    messages: [
      {
        role: "system",
        content:
          "You are a specialized AI assistant that analyzes tweet patterns and suggests improvements to character files. You are given a character file, a similarity analysis, and sample real and generated tweets. You are tasked with providing specific suggestions to modify the character file to make generated tweets more similar to real ones. Only answer in JSON. Only return the JSON array of suggestions, nothing else.",
      },
      { role: "user", content: prompt },
    ],
    response_format: { type: "json_object", schema: jsonSchema },
    temperature: 0.5,
    max_tokens: 10000,
  });

  if (response.choices[0].message?.content) {
    return JSON.parse(
      response.choices[0].message.content
    ) as RefinementSuggestion[];
  } else {
    console.error("No response from LLM");
    return [];
  }
}
