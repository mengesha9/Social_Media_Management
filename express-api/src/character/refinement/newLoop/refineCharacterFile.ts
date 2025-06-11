import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";
import postPrompt from "../prompts/post-prompt";
import { z } from "zod";
import { generatePostsByAdjective } from "./generatePostsByAdjective";
import { generatePostsNaturally } from "./generatePostsNaturally";
import { getCosineSimilarityMetrics } from "./getCosineSimilarity";
import createSuggestions from "./createSuggestions";
import applySuggestions from "./applySuggestions";
import { EvaluationRunner } from "./evaluationRunner";
import { EvaluationResult } from "./evaluationMetrics";
import {
  analyzeAdjectivePerformance,
  generateAdjectiveReport,
} from "../utils/analyzeAdjectivePerformance";
import { convertNaturalToAdjective } from "./utils/convertTweetFormat";
import { evolveVocabulary } from "../utils/vocabularyEvolution";

// Add type for cosine data structure
type CosineDataEntry = {
  initCosine: Awaited<ReturnType<typeof getCosineSimilarityMetrics>>;
  refinedCosine: Awaited<ReturnType<typeof getCosineSimilarityMetrics>>;
};

// New type for comprehensive evaluation data
export type EvaluationDataEntry = {
  initEvaluation: EvaluationResult;
  refinedEvaluation: EvaluationResult;
};

export default async function refineCharacterFile(
  data: {
    characterFile: TargetCharacterAttributes;
    adjectivesMap: Record<string, string[]>;
  },
  realTweets: string[],
  {
    name,
    twitterUsername,
  }: {
    name: string;
    twitterUsername: string;
  },
  options: {
    useNaturalGeneration?: boolean;
    loopCount?: number;
    enableVocabularyEvolution?: boolean;
  } = {}
) {
  const {
    useNaturalGeneration = true,
    loopCount: maxLoops = 3,
    enableVocabularyEvolution = true,
  } = options;

  // data to return
  let initialGeneratedTweets: Record<string, string[]> = {};
  let initialCharacterFile: TargetCharacterAttributes = {
    ...data.characterFile,
  };
  let cosineData: CosineDataEntry[] = [];
  let evaluationData: EvaluationDataEntry[] = [];

  // Initialize evaluation runner
  const evaluationRunner = new EvaluationRunner();

  // loop data
  let loopCount = 0;
  let runningCharacterFile = { ...data.characterFile };
  let runningGeneratedTweets: Record<string, string[]> = {};
  let runningAdjectivesMap = { ...data.adjectivesMap }; // Track evolving adjectives map

  while (loopCount < maxLoops) {
    console.log(
      `[Refinement] Starting refinement loop ${loopCount + 1}/${maxLoops}`
    );
    console.log(
      `[Refinement] Using ${useNaturalGeneration ? "natural" : "adjective-based"} generation`
    );

    if (Object.keys(runningGeneratedTweets).length === 0) {
      if (useNaturalGeneration) {
        // Use natural generation that leverages all character attributes
        runningGeneratedTweets = await generatePostsNaturally(
          name,
          twitterUsername,
          runningCharacterFile,
          4, // posts per category
          5 // number of categories
        );
      } else {
        // Use traditional adjective-based generation
        runningGeneratedTweets = await generatePostsByAdjective(
          name,
          twitterUsername,
          runningCharacterFile,
          runningAdjectivesMap
        );
      }
    }

    console.log("Getting cosine similarity metrics");
    // Use both old cosine similarity and new comprehensive evaluation

    try {
      console.log(
        `[Refinement] Starting parallel evaluation at loop ${loopCount}...`
      );
      const evalStartTime = Date.now();

      // Convert natural format to adjective format for evaluation if needed
      const tweetsForEvaluation = useNaturalGeneration
        ? convertNaturalToAdjective(
            runningGeneratedTweets,
            runningCharacterFile.adjectives
          )
        : runningGeneratedTweets;

      const [initCosine, initEvaluation] = await Promise.all([
        getCosineSimilarityMetrics(
          runningCharacterFile,
          runningAdjectivesMap,
          tweetsForEvaluation,
          realTweets
        ).then((result) => {
          console.log(
            `[Refinement] Cosine similarity completed in ${Date.now() - evalStartTime}ms`
          );
          return result;
        }),
        evaluationRunner
          .evaluate(
            runningCharacterFile,
            runningAdjectivesMap,
            tweetsForEvaluation,
            realTweets
          )
          .then((result) => {
            console.log(
              `[Refinement] Comprehensive evaluation completed in ${Date.now() - evalStartTime}ms`
            );
            return result;
          }),
      ]);

      const evalEndTime = Date.now();
      console.log(
        `[Refinement] Both evaluations completed in ${evalEndTime - evalStartTime}ms`
      );

      if (loopCount === 0) {
        initialGeneratedTweets = runningGeneratedTweets;
      }

      console.log("Creating suggestions");
      console.log(
        `Comprehensive evaluation score: ${initEvaluation.overallScore.toFixed(3)}`
      );
      console.log("Evaluation insights:", initEvaluation.recommendations);

      // Add detailed metric logging
      console.log("\n[Refinement] === Detailed Metric Results ===");
      for (const metric of initEvaluation.metrics) {
        console.log(`\n[${metric.name}]:`);
        console.log(`  Score: ${metric.score.toFixed(4)}`);

        // Log error if metric failed
        if (metric.details.error) {
          console.error(`  ERROR: ${metric.details.error}`);
          continue;
        }

        // Log by-adjective scores if available
        if (metric.details.byAdjective) {
          const sorted = Object.entries(metric.details.byAdjective).sort(
            ([, a], [, b]) => (b as number) - (a as number)
          );
          console.log(
            `  Top 3 adjectives: ${sorted
              .slice(0, 3)
              .map(([adj, score]) => `${adj}:${(score as number).toFixed(3)}`)
              .join(", ")}`
          );
          console.log(
            `  Bottom 3 adjectives: ${sorted
              .slice(-3)
              .map(([adj, score]) => `${adj}:${(score as number).toFixed(3)}`)
              .join(", ")}`
          );
        }

        // Log specific metric details
        if (metric.name === "Style Consistency" && metric.details.components) {
          const features = metric.details.components as any;
          if (features.realFeatures && features.generatedFeatures) {
            console.log(
              `  Tweet length: real=${features.realFeatures.avgLength.toFixed(0)} vs gen=${features.generatedFeatures.avgLength.toFixed(0)}`
            );
            console.log(
              `  Emoji rate: real=${features.realFeatures.emojiRate.toFixed(2)} vs gen=${features.generatedFeatures.emojiRate.toFixed(2)}`
            );
          }
        }

        // Log insights
        if (metric.insights && metric.insights.length > 0) {
          console.log(`  Insights:`);
          metric.insights.forEach((insight) => console.log(`    - ${insight}`));
        }
      }
      console.log("[Refinement] === End Metric Results ===\n");

      // Use comprehensive evaluation for suggestions
      const suggestStartTime = Date.now();
      const suggestions = await createSuggestions(
        runningGeneratedTweets,
        realTweets,
        runningCharacterFile,
        initEvaluation
      );
      console.log(
        `[Refinement] Suggestions created in ${Date.now() - suggestStartTime}ms`
      );

      console.log("Applying suggestions");
      const applyStartTime = Date.now();
      const refinedCharacterFile = await applySuggestions(
        runningCharacterFile,
        suggestions,
        Object.values(runningGeneratedTweets).flat(),
        realTweets
      );
      console.log(
        `[Refinement] Suggestions applied in ${Date.now() - applyStartTime}ms`
      );

      console.log("Generating refined posts");
      const genStartTime = Date.now();
      const refinedTweets = useNaturalGeneration
        ? await generatePostsNaturally(
            name,
            twitterUsername,
            refinedCharacterFile,
            4, // posts per category
            5 // number of categories
          )
        : await generatePostsByAdjective(
            name,
            twitterUsername,
            refinedCharacterFile,
            runningAdjectivesMap
          );
      console.log(
        `[Refinement] Refined posts generated in ${Date.now() - genStartTime}ms`
      );

      console.log("Getting refined cosine similarity metrics");
      const refinedEvalStartTime = Date.now();

      // Convert refined tweets if using natural generation
      const refinedTweetsForEvaluation = useNaturalGeneration
        ? convertNaturalToAdjective(
            refinedTweets,
            refinedCharacterFile.adjectives
          )
        : refinedTweets;

      const [refinedCosine, refinedEvaluation] = await Promise.all([
        getCosineSimilarityMetrics(
          refinedCharacterFile,
          runningAdjectivesMap,
          refinedTweetsForEvaluation,
          realTweets
        ).then((result) => {
          console.log(
            `[Refinement] Refined cosine completed in ${Date.now() - refinedEvalStartTime}ms`
          );
          return result;
        }),
        evaluationRunner
          .evaluate(
            refinedCharacterFile,
            runningAdjectivesMap,
            refinedTweetsForEvaluation,
            realTweets
          )
          .then((result) => {
            console.log(
              `[Refinement] Refined evaluation completed in ${Date.now() - refinedEvalStartTime}ms`
            );
            return result;
          }),
      ]);
      console.log(
        `[Refinement] Both refined evaluations completed in ${Date.now() - refinedEvalStartTime}ms`
      );

      console.log(
        `Refined cosine: ${refinedCosine.byAdjective.average.toFixed(3)}, Initial cosine: ${initCosine.byAdjective.average.toFixed(3)}`
      );
      console.log(
        `Comprehensive - Refined: ${refinedEvaluation.overallScore.toFixed(3)}, Initial: ${initEvaluation.overallScore.toFixed(3)}`
      );

      // Use comprehensive evaluation for decision making
      if (refinedEvaluation.overallScore > initEvaluation.overallScore) {
        console.log("Refined evaluation is better, saving");
        console.log("Improvement insights:", refinedEvaluation.recommendations);
        runningCharacterFile = { ...refinedCharacterFile };
        runningGeneratedTweets = { ...refinedTweets };
      } else {
        console.log(
          "Refined evaluation did not improve, keeping current version"
        );
      }

      cosineData.push({
        initCosine,
        refinedCosine,
      });

      evaluationData.push({
        initEvaluation,
        refinedEvaluation,
      });

      // Vocabulary Evolution - Apply after each loop except the last
      if (
        enableVocabularyEvolution &&
        loopCount < maxLoops - 1 &&
        evaluationData.length > 0
      ) {
        console.log("\n[Refinement] === Vocabulary Evolution ===");

        // Analyze current performance
        const analysis = analyzeAdjectivePerformance(evaluationData);

        // Collect high-performing posts (score > 0.7)
        const highPerformingPosts: string[] = [];
        const cosineMetric = (
          refinedEvaluation.overallScore > initEvaluation.overallScore
            ? refinedEvaluation
            : initEvaluation
        ).metrics.find((m) => m.name === "Cosine Similarity");

        if (cosineMetric?.details.byAdjective) {
          Object.entries(cosineMetric.details.byAdjective).forEach(
            ([adj, score]) => {
              if ((score as number) > 0.7) {
                const posts = runningGeneratedTweets[adj] || [];
                highPerformingPosts.push(...posts);
              }
            }
          );
        }

        // Evolve vocabulary
        const evolution = await evolveVocabulary(
          runningCharacterFile,
          analysis.reports,
          highPerformingPosts.slice(0, 30), // Limit to prevent token overflow
          realTweets
        );

        console.log(`[VocabEvolution] Results:`);
        evolution.evolutionInsights.forEach((insight) =>
          console.log(`  - ${insight}`)
        );

        if (evolution.removedAdjectives.length > 0) {
          console.log(
            `[VocabEvolution] Removed: ${evolution.removedAdjectives.join(", ")}`
          );
        }

        if (evolution.addedAdjectives.length > 0) {
          console.log(
            `[VocabEvolution] Added: ${evolution.addedAdjectives.join(", ")}`
          );

          // Generate example tweets for new adjectives
          for (const newAdj of evolution.addedAdjectives) {
            // Use high-performing posts as examples for new adjectives
            runningAdjectivesMap[newAdj] = highPerformingPosts.slice(0, 5);
          }
        }

        // Update character file with evolved vocabulary
        runningCharacterFile = {
          ...runningCharacterFile,
          adjectives: evolution.finalAdjectives,
        };

        // Remove obsolete adjectives from map
        evolution.removedAdjectives.forEach((adj) => {
          delete runningAdjectivesMap[adj];
        });

        // Clear generated tweets to force regeneration with new vocabulary
        runningGeneratedTweets = {};

        console.log(
          `[VocabEvolution] Updated adjectives: ${runningCharacterFile.adjectives.join(", ")}`
        );
        console.log("[Refinement] === End Vocabulary Evolution ===\n");
      }

      loopCount++;
    } catch (error) {
      console.error(`Error in refinement loop ${loopCount}:`, error);

      // Try to continue with just cosine similarity if comprehensive evaluation fails
      try {
        console.log("Falling back to cosine similarity only");
        const fallbackStartTime = Date.now();

        // Convert for evaluation if using natural generation
        const fallbackTweetsForEvaluation = useNaturalGeneration
          ? convertNaturalToAdjective(
              runningGeneratedTweets,
              runningCharacterFile.adjectives
            )
          : runningGeneratedTweets;

        const initCosine = await getCosineSimilarityMetrics(
          runningCharacterFile,
          runningAdjectivesMap,
          fallbackTweetsForEvaluation,
          realTweets
        );
        console.log(
          `[Refinement] Fallback cosine completed in ${Date.now() - fallbackStartTime}ms`
        );

        if (loopCount === 0) {
          initialGeneratedTweets = runningGeneratedTweets;
        }

        // Create simple suggestions based on cosine similarity only
        const suggestions = await createSuggestions(
          runningGeneratedTweets,
          realTweets,
          runningCharacterFile,
          initCosine
        );

        console.log("Applying suggestions (cosine only)");
        const refinedCharacterFile = await applySuggestions(
          runningCharacterFile,
          suggestions,
          Object.values(runningGeneratedTweets).flat(),
          realTweets
        );

        const refinedTweets = useNaturalGeneration
          ? await generatePostsNaturally(
              name,
              twitterUsername,
              refinedCharacterFile,
              4, // posts per category
              5 // number of categories
            )
          : await generatePostsByAdjective(
              name,
              twitterUsername,
              refinedCharacterFile,
              runningAdjectivesMap
            );

        const refinedCosineStartTime = Date.now();

        // Convert refined tweets for evaluation
        const refinedFallbackTweetsForEvaluation = useNaturalGeneration
          ? convertNaturalToAdjective(
              refinedTweets,
              refinedCharacterFile.adjectives
            )
          : refinedTweets;

        const refinedCosine = await getCosineSimilarityMetrics(
          refinedCharacterFile,
          runningAdjectivesMap,
          refinedFallbackTweetsForEvaluation,
          realTweets
        );

        console.log(
          `[Refinement] Fallback refined cosine completed in ${Date.now() - refinedCosineStartTime}ms`
        );

        console.log(
          `Fallback - Refined cosine: ${refinedCosine.byAdjective.average.toFixed(3)}, Initial cosine: ${initCosine.byAdjective.average.toFixed(3)}`
        );

        if (
          refinedCosine.byAdjective.average > initCosine.byAdjective.average
        ) {
          console.log("Refined cosine is better, saving");
          runningCharacterFile = { ...refinedCharacterFile };
          runningGeneratedTweets = { ...refinedTweets };
        }

        cosineData.push({
          initCosine,
          refinedCosine,
        });
      } catch (fallbackError) {
        console.error(
          `Fallback also failed in loop ${loopCount}:`,
          fallbackError
        );
        // Skip this iteration entirely
      }

      loopCount++;
    }
  }

  // Analyze adjective performance
  if (evaluationData.length > 0) {
    console.log("\n[Refinement] === Adjective Performance Analysis ===");
    const analysis = analyzeAdjectivePerformance(evaluationData);
    const report = generateAdjectiveReport(analysis);
    console.log(report);
    console.log("[Refinement] === End Performance Analysis ===\n");
  }

  return {
    characterFile: runningCharacterFile,
    initialCharacterFile,
    initialGeneratedTweets,
    refinedGeneratedTweets: runningGeneratedTweets,
    cosineData,
    evaluationData,
  };
}
