import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";
import postPrompt from "../prompts/post-prompt";
import { z } from "zod";
import { generatePostsByAdjective } from "./generatePostsByAdjective";
import { getCosineSimilarityMetrics } from "./getCosineSimilarity";
import createSuggestions from "./createSuggestions";
import applySuggestions from "./applySuggestions";
import { EvaluationRunner } from "./evaluationRunner";
import { EvaluationResult } from "./evaluationMetrics";

// Add type for cosine data structure
type CosineDataEntry = {
  initCosine: Awaited<ReturnType<typeof getCosineSimilarityMetrics>>;
  refinedCosine: Awaited<ReturnType<typeof getCosineSimilarityMetrics>>;
};

// New type for comprehensive evaluation data
type EvaluationDataEntry = {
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
  }
) {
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

  while (loopCount < 5) {
    console.log("Generating example posts");
    if (Object.keys(runningGeneratedTweets).length === 0) {
      runningGeneratedTweets = await generatePostsByAdjective(
        name,
        twitterUsername,
        runningCharacterFile,
        data.adjectivesMap
      );
    }

    console.log("Getting cosine similarity metrics");
    // Use both old cosine similarity and new comprehensive evaluation
    const [initCosine, initEvaluation] = await Promise.all([
      getCosineSimilarityMetrics(
        runningCharacterFile,
        data.adjectivesMap,
        runningGeneratedTweets,
        realTweets
      ),
      evaluationRunner.evaluate(
        runningCharacterFile,
        data.adjectivesMap,
        runningGeneratedTweets,
        realTweets
      ),
    ]);

    if (loopCount === 0) {
      initialGeneratedTweets = runningGeneratedTweets;
    }

    console.log("Creating suggestions");
    console.log(
      `Comprehensive evaluation score: ${initEvaluation.overallScore.toFixed(3)}`
    );
    console.log("Evaluation insights:", initEvaluation.recommendations);

    // Use comprehensive evaluation for suggestions
    const suggestions = await createSuggestions(
      runningGeneratedTweets,
      realTweets,
      runningCharacterFile,
      initEvaluation
    );

    console.log("Applying suggestions");
    const refinedCharacterFile = await applySuggestions(
      runningCharacterFile,
      suggestions,
      Object.values(runningGeneratedTweets).flat(),
      realTweets
    );

    console.log("Generating refined posts");
    const refinedTweets = await generatePostsByAdjective(
      name,
      twitterUsername,
      refinedCharacterFile,
      data.adjectivesMap
    );

    console.log("Getting refined cosine similarity metrics");
    const [refinedCosine, refinedEvaluation] = await Promise.all([
      getCosineSimilarityMetrics(
        refinedCharacterFile,
        data.adjectivesMap,
        refinedTweets,
        realTweets
      ),
      evaluationRunner.evaluate(
        refinedCharacterFile,
        data.adjectivesMap,
        refinedTweets,
        realTweets
      ),
    ]);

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

    loopCount++;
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
