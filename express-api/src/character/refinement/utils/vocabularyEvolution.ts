import Together from "together-ai";
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";
import { AdjectivePerformanceReport } from "./analyzeAdjectivePerformance";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

// Get Together client
let together: Together | null = null;

function getTogetherClient(): Together {
  if (!together) {
    const togetherKey = process.env.TOGETHER_API_KEY;
    if (!togetherKey) {
      throw new Error("TOGETHER_API_KEY is not set");
    }
    together = new Together({
      apiKey: togetherKey,
    });
  }
  return together;
}

// Schema for new adjectives discovery
const newAdjectivesSchema = z.array(
  z.object({
    adjective: z.string(),
    evidence: z.array(z.string()).min(3), // At least 3 supporting tweets
    confidence: z.number().min(0).max(1),
  })
);

const jsonSchema = zodToJsonSchema(newAdjectivesSchema, {
  target: "openAi",
});

export interface VocabularyEvolutionResult {
  removedAdjectives: string[];
  addedAdjectives: string[];
  finalAdjectives: string[];
  evolutionInsights: string[];
}

/**
 * Evolve vocabulary by removing poor performers and discovering new traits
 * @param characterFile Current character file
 * @param performanceReports Adjective performance analysis
 * @param highPerformingPosts Posts that scored > 0.7 similarity
 * @param realTweets Original user tweets for reference
 */
export async function evolveVocabulary(
  characterFile: TargetCharacterAttributes,
  performanceReports: AdjectivePerformanceReport[],
  highPerformingPosts: string[],
  realTweets: string[]
): Promise<VocabularyEvolutionResult> {
  console.log("[VocabEvolution] Starting vocabulary evolution...");

  // Step 1: Remove poor performers
  const adjectivesToRemove = performanceReports
    .filter(
      (r) =>
        r.recommendation === "remove" ||
        (r.recommendation === "merge" && r.averageScore < 0.2)
    )
    .map((r) => r.adjective);

  const adjectivesToKeep = characterFile.adjectives.filter(
    (adj) => !adjectivesToRemove.includes(adj)
  );

  console.log(
    `[VocabEvolution] Removing ${adjectivesToRemove.length} poor performers: ${adjectivesToRemove.join(", ")}`
  );
  console.log(`[VocabEvolution] Keeping ${adjectivesToKeep.length} adjectives`);

  // Step 2: Discover new adjectives if we removed too many
  let newAdjectives: string[] = [];
  const minAdjectives = 12;
  const maxAdjectives = 18;

  if (
    adjectivesToKeep.length < minAdjectives &&
    highPerformingPosts.length > 0
  ) {
    console.log(
      "[VocabEvolution] Discovering new adjectives from high-performing content..."
    );

    const discoveryPrompt = `You are analyzing high-performing AI-generated posts that successfully captured a user's personality. Your task is to identify NEW personality traits/adjectives that are NOT in the current list but are clearly demonstrated in these successful posts.

Current adjectives (DO NOT suggest these): ${adjectivesToKeep.join(", ")}

High-performing generated posts:
${highPerformingPosts.slice(0, 20).join("\n---\n")}

Sample real user tweets for reference:
${realTweets.slice(0, 15).join("\n---\n")}

Identify 3-5 NEW adjectives that:
1. Are clearly demonstrated in the high-performing posts
2. Match patterns in the real tweets
3. Are specific and unique (not generic)
4. Are NOT in the current adjectives list
5. Would help capture missing aspects of the personality

For each new adjective, provide:
- The adjective itself
- At least 3 examples from the posts that demonstrate it
- Confidence score (0-1) based on evidence strength`;

    try {
      const response = await getTogetherClient().chat.completions.create({
        model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
        messages: [
          {
            role: "system",
            content:
              "You are a personality analysis expert. Only respond with valid JSON.",
          },
          {
            role: "user",
            content: discoveryPrompt,
          },
        ],
        response_format: { type: "json_object", schema: jsonSchema },
        temperature: 0.3,
        max_tokens: 2000,
      });

      if (response.choices[0].message?.content) {
        const discovered = JSON.parse(response.choices[0].message.content);

        // Filter by confidence and take top performers
        newAdjectives = discovered
          .filter((item: any) => item.confidence > 0.7)
          .sort((a: any, b: any) => b.confidence - a.confidence)
          .slice(0, Math.min(5, maxAdjectives - adjectivesToKeep.length))
          .map((item: any) => item.adjective);

        console.log(
          `[VocabEvolution] Discovered ${newAdjectives.length} new adjectives: ${newAdjectives.join(", ")}`
        );
      }
    } catch (error) {
      console.error(
        "[VocabEvolution] Error discovering new adjectives:",
        error
      );
    }
  }

  // Step 3: Combine and optimize final list
  let finalAdjectives = [...adjectivesToKeep, ...newAdjectives];

  // If still too many, keep only top performers
  if (finalAdjectives.length > maxAdjectives) {
    const topPerformers = performanceReports
      .filter((r) => adjectivesToKeep.includes(r.adjective))
      .sort((a, b) => b.averageScore - a.averageScore)
      .slice(0, maxAdjectives)
      .map((r) => r.adjective);

    finalAdjectives = [...topPerformers, ...newAdjectives];
  }

  // Generate insights
  const evolutionInsights: string[] = [];

  if (adjectivesToRemove.length > 0) {
    evolutionInsights.push(
      `Removed ${adjectivesToRemove.length} underperforming adjectives to reduce noise`
    );
  }

  if (newAdjectives.length > 0) {
    evolutionInsights.push(
      `Discovered ${newAdjectives.length} new traits from successful content patterns`
    );
  }

  const avgScoreBefore =
    performanceReports.reduce((sum, r) => sum + r.averageScore, 0) /
    performanceReports.length;
  evolutionInsights.push(
    `Vocabulary optimized from ${characterFile.adjectives.length} to ${finalAdjectives.length} adjectives`
  );

  return {
    removedAdjectives: adjectivesToRemove,
    addedAdjectives: newAdjectives,
    finalAdjectives,
    evolutionInsights,
  };
}
