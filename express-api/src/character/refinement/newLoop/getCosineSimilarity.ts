import Together from "together-ai";
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";

// Delay Together client initialization until first use
let together: Together | null = null;

function getTogetherClient(): Together {
  if (!together) {
    const togetherKey = process.env.TOGETHER_API_KEY;
    if (!togetherKey) {
      console.error(
        "[Cosine] TOGETHER_API_KEY is not set in environment variables"
      );
      throw new Error("TOGETHER_API_KEY is not set");
    }
    console.log(
      `[Cosine] Initializing Together client with API key: ${togetherKey.substring(0, 10)}...`
    );
    together = new Together({
      apiKey: togetherKey,
    });
  }
  return together;
}

const createTogetherPromise = async (
  characterFile: TargetCharacterAttributes,
  adjectivesMap: Record<string, string[]>,
  adjective: string,
  initTweets: Record<string, string[]>
) => {
  const startTime = Date.now();
  console.log(`[Cosine] Starting embedding for adjective: ${adjective}`);

  // Check if we have tweets for this adjective
  if (!initTweets[adjective] || initTweets[adjective].length === 0) {
    console.warn(
      `[Cosine] No generated tweets for adjective: ${adjective}, skipping`
    );
    return {
      adjective,
      cosineSimilarity: 0, // Default to 0 similarity for missing tweets
    };
  }

  if (!adjectivesMap[adjective] || adjectivesMap[adjective].length === 0) {
    console.warn(
      `[Cosine] No real tweets for adjective: ${adjective}, skipping`
    );
    return {
      adjective,
      cosineSimilarity: 0, // Default to 0 similarity for missing tweets
    };
  }

  const generatedAdjectiveTweets = initTweets[adjective].join(", ");
  const realAdjectiveTweets = adjectivesMap[adjective].join(", ");

  // Check for empty strings after joining
  if (!generatedAdjectiveTweets.trim() || !realAdjectiveTweets.trim()) {
    console.warn(
      `[Cosine] Empty tweet content for adjective: ${adjective}, skipping`
    );
    return {
      adjective,
      cosineSimilarity: 0,
    };
  }

  console.log(
    `[Cosine] ${adjective} - Generated tweets length: ${generatedAdjectiveTweets.length} chars`
  );
  console.log(
    `[Cosine] ${adjective} - Real tweets length: ${realAdjectiveTweets.length} chars`
  );
  console.log(
    `[Cosine] ${adjective} - Number of generated tweets: ${initTweets[adjective].length}`
  );
  console.log(
    `[Cosine] ${adjective} - Number of real tweets: ${adjectivesMap[adjective].length}`
  );

  const apiStartTime = Date.now();
  console.log(`[Cosine] ${adjective} - Calling Together API for embeddings...`);

  // Add retry logic for API calls
  let retries = 0;
  const maxRetries = 3;
  const retryDelay = 1000; // 1 second

  while (retries < maxRetries) {
    try {
      const response = await getTogetherClient().embeddings.create({
        model: "togethercomputer/m2-bert-80M-8k-retrieval",
        input: [generatedAdjectiveTweets, realAdjectiveTweets],
      });

      const apiEndTime = Date.now();
      console.log(
        `[Cosine] ${adjective} - Together API call completed in ${apiEndTime - apiStartTime}ms`
      );

      const realAdjectiveEmbedding = response.data[0].embedding;
      const generatedAdjectiveEmbedding = response.data[1].embedding;

      // just for math notation, easier to make sure im doing it right
      const adjVecA = realAdjectiveEmbedding;
      const adjVecB = generatedAdjectiveEmbedding;

      const dotProduct = adjVecA.reduce(
        (sum, val, i) => sum + val * adjVecB[i],
        0
      );
      const magnitudeA = Math.sqrt(
        adjVecA.reduce((sum, val) => sum + val * val, 0)
      );
      const magnitudeB = Math.sqrt(
        adjVecB.reduce((sum, val) => sum + val * val, 0)
      );

      const cosineSimilarity = dotProduct / (magnitudeA * magnitudeB);

      const endTime = Date.now();
      console.log(
        `[Cosine] ${adjective} - Cosine similarity: ${cosineSimilarity.toFixed(4)}, Total time: ${endTime - startTime}ms`
      );

      return {
        adjective,
        cosineSimilarity,
      };
    } catch (error) {
      retries++;
      console.error(
        `[Cosine] ${adjective} - API Error (attempt ${retries}/${maxRetries}):`,
        error
      );

      if (retries >= maxRetries) {
        throw error;
      }

      console.log(`[Cosine] ${adjective} - Retrying in ${retryDelay}ms...`);
      await new Promise((resolve) => setTimeout(resolve, retryDelay));
    }
  }

  throw new Error(`Failed to get embeddings after ${maxRetries} attempts`);
};

export const getCosineSimilarityMetrics = async (
  characterFile: TargetCharacterAttributes,
  adjectivesMap: Record<string, string[]>,
  initTweets: Record<string, string[]>,
  realTweets: string[]
) => {
  const overallStartTime = Date.now();
  console.log(`[Cosine] === Starting Cosine Similarity Calculation ===`);
  console.log(
    `[Cosine] Number of adjectives: ${Object.keys(initTweets).length}`
  );
  console.log(`[Cosine] Total real tweets: ${realTweets.length}`);

  // so, we have to create embeddings between the generated example posts for each adjective
  // and the real posts for each adjective. So lets do that

  let cosineSimilarityMetrics: Record<string, number> = {};

  console.log(`[Cosine] Creating embedding promises for each adjective...`);
  const togetherPromises = Object.keys(initTweets).map((adjective) => {
    return createTogetherPromise(
      characterFile,
      adjectivesMap,
      adjective,
      initTweets
    );
  });

  console.log(
    `[Cosine] Waiting for ${togetherPromises.length} adjective embeddings...`
  );
  const adjectiveStartTime = Date.now();
  const responses = await Promise.all(togetherPromises);
  const adjectiveEndTime = Date.now();
  console.log(
    `[Cosine] All adjective embeddings completed in ${adjectiveEndTime - adjectiveStartTime}ms`
  );

  for (const response of responses) {
    cosineSimilarityMetrics[response.adjective] = response.cosineSimilarity;
  }

  const averageCosineSimilarity =
    Object.values(cosineSimilarityMetrics).reduce((sum, val) => sum + val, 0) /
    Object.keys(cosineSimilarityMetrics).length;

  console.log(
    `[Cosine] Average cosine similarity across adjectives: ${averageCosineSimilarity.toFixed(4)}`
  );

  const realJoinedTweets = realTweets.join(", ");
  const generatedJoinedTweets = Object.values(initTweets).flat().join(", ");

  console.log(`[Cosine] Preparing overall embeddings...`);
  console.log(
    `[Cosine] Real tweets combined length: ${realJoinedTweets.length} chars`
  );
  console.log(
    `[Cosine] Generated tweets combined length: ${generatedJoinedTweets.length} chars`
  );

  // Check for empty overall tweets
  if (!realJoinedTweets.trim() || !generatedJoinedTweets.trim()) {
    console.error(
      `[Cosine] Empty overall tweets, cannot calculate overall similarity`
    );
    return {
      byAdjective: {
        average: averageCosineSimilarity,
        invidial: cosineSimilarityMetrics,
      },
      overall: 0, // Default to 0 if we can't calculate overall
    };
  }

  // we can speed this up by making both of these async promises go at the same time,
  // but im lazy and tryna get this done rn

  // now get it for all generated and real tweets.
  const overallApiStartTime = Date.now();
  console.log(`[Cosine] Calling Together API for overall embeddings...`);

  // Add retry logic for overall embeddings
  let retries = 0;
  const maxRetries = 3;
  const retryDelay = 1000;

  while (retries < maxRetries) {
    try {
      const allEmbeddings = await getTogetherClient().embeddings.create({
        model: "togethercomputer/m2-bert-80M-8k-retrieval",
        input: [realJoinedTweets, generatedJoinedTweets],
      });

      const overallApiEndTime = Date.now();
      console.log(
        `[Cosine] Overall embeddings API call completed in ${overallApiEndTime - overallApiStartTime}ms`
      );

      const realEmbedding = allEmbeddings.data[0].embedding;
      const generatedEmbedding = allEmbeddings.data[1].embedding;

      const allVecA = realEmbedding;
      const allVecB = generatedEmbedding;

      const dotProduct = allVecA.reduce(
        (sum, val, i) => sum + val * allVecB[i],
        0
      );
      const magnitudeA = Math.sqrt(
        allVecA.reduce((sum, val) => sum + val * val, 0)
      );
      const magnitudeB = Math.sqrt(
        allVecB.reduce((sum, val) => sum + val * val, 0)
      );

      const allCosineSimilarity = dotProduct / (magnitudeA * magnitudeB);

      const overallEndTime = Date.now();
      console.log(
        `[Cosine] Overall cosine similarity: ${allCosineSimilarity.toFixed(4)}`
      );
      console.log(
        `[Cosine] === Total Cosine Similarity Calculation Time: ${overallEndTime - overallStartTime}ms ===`
      );

      return {
        byAdjective: {
          average: averageCosineSimilarity,
          invidial: cosineSimilarityMetrics,
        },
        overall: allCosineSimilarity,
      };
    } catch (error) {
      retries++;
      console.error(
        `[Cosine] Overall embeddings API Error (attempt ${retries}/${maxRetries}):`,
        error
      );

      if (retries >= maxRetries) {
        throw error;
      }

      console.log(
        `[Cosine] Overall embeddings - Retrying in ${retryDelay}ms...`
      );
      await new Promise((resolve) => setTimeout(resolve, retryDelay));
    }
  }

  throw new Error(
    `Failed to get overall embeddings after ${maxRetries} attempts`
  );
};
