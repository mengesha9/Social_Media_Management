import Together from "together-ai";
import { TargetCharacterAttributes } from "../../../initial-creation/createInitialCharacterFileFromTweets";
import { EvaluationMetric, MetricResult } from "../evaluationMetrics";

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

export class CosineSimilarityMetric implements EvaluationMetric {
  name = "Cosine Similarity";
  weight = 0.4; // Can be adjusted based on importance

  private async createTogetherPromise(
    characterFile: TargetCharacterAttributes,
    adjectivesMap: Record<string, string[]>,
    adjective: string,
    generatedTweets: Record<string, string[]>
  ) {
    const generatedAdjectiveTweets = generatedTweets[adjective].join(", ");
    const realAdjectiveTweets = adjectivesMap[adjective].join(", ");

    const response = await getTogetherClient().embeddings.create({
      model: "togethercomputer/m2-bert-80M-8k-retrieval",
      input: [generatedAdjectiveTweets, realAdjectiveTweets],
    });

    const realAdjectiveEmbedding = response.data[1].embedding;
    const generatedAdjectiveEmbedding = response.data[0].embedding;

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

    return {
      adjective,
      cosineSimilarity,
    };
  }

  async evaluate(
    characterFile: TargetCharacterAttributes,
    adjectivesMap: Record<string, string[]>,
    generatedTweets: Record<string, string[]>,
    realTweets: string[]
  ): Promise<MetricResult> {
    let cosineSimilarityMetrics: Record<string, number> = {};

    // Calculate cosine similarity for each adjective
    const togetherPromises = Object.keys(generatedTweets).map((adjective) => {
      return this.createTogetherPromise(
        characterFile,
        adjectivesMap,
        adjective,
        generatedTweets
      );
    });

    const responses = await Promise.all(togetherPromises);

    for (const response of responses) {
      cosineSimilarityMetrics[response.adjective] = response.cosineSimilarity;
    }

    const averageCosineSimilarity =
      Object.values(cosineSimilarityMetrics).reduce(
        (sum, val) => sum + val,
        0
      ) / Object.keys(cosineSimilarityMetrics).length;

    // Calculate overall cosine similarity
    const realJoinedTweets = realTweets.join(", ");
    const generatedJoinedTweets = Object.values(generatedTweets)
      .flat()
      .join(", ");

    const allEmbeddings = await getTogetherClient().embeddings.create({
      model: "togethercomputer/m2-bert-80M-8k-retrieval",
      input: [realJoinedTweets, generatedJoinedTweets],
    });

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

    // Generate insights based on the scores
    const insights: string[] = [];

    if (averageCosineSimilarity < 0.5) {
      insights.push(
        "Low semantic similarity detected - generated tweets may not capture the essence of real tweets"
      );
    }

    // Find poorly performing adjectives
    const poorAdjectives = Object.entries(cosineSimilarityMetrics)
      .filter(([_, score]) => score < 0.4)
      .map(([adj, _]) => adj);

    if (poorAdjectives.length > 0) {
      insights.push(
        `Adjectives with poor similarity: ${poorAdjectives.join(", ")}`
      );
    }

    return {
      name: this.name,
      score: averageCosineSimilarity, // Use average as the main score
      details: {
        byAdjective: cosineSimilarityMetrics,
        overall: allCosineSimilarity,
        components: {
          averageByAdjective: averageCosineSimilarity,
        },
      },
      insights,
    };
  }
}
