import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";
import postPrompt from "../prompts/post-prompt";
import { z } from "zod";
import { generatePostsByAdjective } from "./generatePostsByAdjective";
import { getCosineSimilarityMetrics } from "./getCosineSimilarity";
import createSuggestions from "./createSuggestions";
import applySuggestions from "./applySuggestions";

// Add type for cosine data structure
type CosineDataEntry = {
  initCosine: Awaited<ReturnType<typeof getCosineSimilarityMetrics>>;
  refinedCosine: Awaited<ReturnType<typeof getCosineSimilarityMetrics>>;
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

    return {
      characterFile: runningCharacterFile,
      initialCharacterFile: data.characterFile,
      initialGeneratedTweets,
      refinedGeneratedTweets: runningGeneratedTweets,
      cosineData: {
        initCosine: 0,
        refinedCosine: {},
      },
    };

    console.log("Getting cosine similarity metrics");
    const initCosine = await getCosineSimilarityMetrics(
      runningCharacterFile,
      data.adjectivesMap,
      runningGeneratedTweets,
      realTweets
    );
    if (loopCount === 0) {
      initialGeneratedTweets = runningGeneratedTweets;
    }

    console.log("Creating suggestions");
    const suggestions = await createSuggestions(
      runningGeneratedTweets,
      realTweets,
      runningCharacterFile,
      initCosine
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
    const refinedCosine = await getCosineSimilarityMetrics(
      refinedCharacterFile,
      data.adjectivesMap,
      refinedTweets,
      realTweets
    );

    console.log(
      `Refined cosine: ${refinedCosine.byAdjective.average.toFixed(3)}, Initial cosine: ${initCosine.byAdjective.average.toFixed(3)}`
    );
    if (refinedCosine.byAdjective.average > initCosine.byAdjective.average) {
      console.log("Refined cosine is better, saving");
      runningCharacterFile = { ...refinedCharacterFile };
      runningGeneratedTweets = { ...refinedTweets };
    }

    cosineData.push({
      initCosine,
      refinedCosine,
    });

    loopCount++;
  }
  return {
    characterFile: runningCharacterFile,
    initialCharacterFile,
    initialGeneratedTweets,
    refinedGeneratedTweets: runningGeneratedTweets,
    cosineData,
  };
}
