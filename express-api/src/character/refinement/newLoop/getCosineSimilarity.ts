import Together from "together-ai";
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";

// Delay Together client initialization until first use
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

const createTogetherPromise = async (
  characterFile: TargetCharacterAttributes,
  adjectivesMap: Record<string, string[]>,
  adjective: string,
  initTweets: Record<string, string[]>
) => {
  const generatedAdjectiveTweets = initTweets[adjective].join(", ");
  const realAdjectiveTweets = adjectivesMap[adjective].join(", ");

  const response = await getTogetherClient().embeddings.create({
    model: "togethercomputer/m2-bert-80M-8k-retrieval",
    input: [generatedAdjectiveTweets, realAdjectiveTweets],
  });

  const realAdjectiveEmbedding = response.data[0].embedding;
  const generatedAdjectiveEmbedding = response.data[1].embedding;

  // just for math notation, easier to make sure im doing it right
  const adjVecA = realAdjectiveEmbedding;
  const adjVecB = generatedAdjectiveEmbedding;

  const dotProduct = adjVecA.reduce((sum, val, i) => sum + val * adjVecB[i], 0);
  const magnitudeA = Math.sqrt(
    adjVecA.reduce((sum, val) => sum + val * val, 0)
  );
  const magnitudeB = Math.sqrt(
    adjVecB.reduce((sum, val) => sum + val * val, 0)
  );

  const cosineSimilarity = dotProduct / (magnitudeA * magnitudeB);

  return {
    adjective,
    cosineSimilarity,
  };
};

export const getCosineSimilarityMetrics = async (
  characterFile: TargetCharacterAttributes,
  adjectivesMap: Record<string, string[]>,
  initTweets: Record<string, string[]>,
  realTweets: string[]
) => {
  // so, we have to create embeddings between the generated example posts for each adjective
  // and the real posts for each adjective. So lets do that

  let cosineSimilarityMetrics: Record<string, number> = {};

  const togetherPromises = Object.keys(initTweets).map((adjective) => {
    return createTogetherPromise(
      characterFile,
      adjectivesMap,
      adjective,
      initTweets
    );
  });

  const responses = await Promise.all(togetherPromises);

  for (const response of responses) {
    cosineSimilarityMetrics[response.adjective] = response.cosineSimilarity;
  }

  const averageCosineSimilarity =
    Object.values(cosineSimilarityMetrics).reduce((sum, val) => sum + val, 0) /
    Object.keys(cosineSimilarityMetrics).length;

  const realJoinedTweets = realTweets.join(", ");
  const generatedJoinedTweets = Object.values(initTweets).flat().join(", ");

  // we can speed this up by making both of these async promises go at the same time,
  // but im lazy and tryna get this done rn

  // now get it for all generated and real tweets.
  const allEmbeddings = await getTogetherClient().embeddings.create({
    model: "togethercomputer/m2-bert-80M-8k-retrieval",
    input: [realJoinedTweets, generatedJoinedTweets],
  });

  const realEmbedding = allEmbeddings.data[0].embedding;
  const generatedEmbedding = allEmbeddings.data[1].embedding;

  const allVecA = realEmbedding;
  const allVecB = generatedEmbedding;

  const dotProduct = allVecA.reduce((sum, val, i) => sum + val * allVecB[i], 0);
  const magnitudeA = Math.sqrt(
    allVecA.reduce((sum, val) => sum + val * val, 0)
  );
  const magnitudeB = Math.sqrt(
    allVecB.reduce((sum, val) => sum + val * val, 0)
  );

  const allCosineSimilarity = dotProduct / (magnitudeA * magnitudeB);

  return {
    byAdjective: {
      average: averageCosineSimilarity,
      invidial: cosineSimilarityMetrics,
    },
    overall: allCosineSimilarity,
  };
};
