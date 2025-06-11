import Together from "together-ai";
import { TargetCharacterAttributes } from "../../../initial-creation/createInitialCharacterFileFromTweets";
import { EvaluationMetric, MetricResult } from "../evaluationMetrics";
import {
  tokenizeText,
  initializeBertTokenizer,
} from "../tokenizer/bertTokenizer";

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

// Track tokenizer initialization state
let tokenizerInitialized = false;
let tokenizerInitPromise: Promise<void> | null = null;

async function ensureTokenizerInitialized(): Promise<void> {
  if (tokenizerInitialized) {
    return;
  }

  if (tokenizerInitPromise) {
    await tokenizerInitPromise;
    return;
  }

  tokenizerInitPromise = initializeBertTokenizer()
    .then(() => {
      tokenizerInitialized = true;
      console.log("BERT tokenizer initialized successfully");
    })
    .catch((error) => {
      console.error("Failed to initialize BERT tokenizer:", error);
      // Don't set initialized to true, but clear the promise so it can retry
      tokenizerInitPromise = null;
      throw error;
    });

  await tokenizerInitPromise;
}

export class BERTScoreMetric implements EvaluationMetric {
  name = "BERT Score (Token-Level)";
  weight = 0.3; // Complementary weight to cosine similarity

  // Cache for token embeddings to avoid re-computing
  private embeddingCache = new Map<string, number[]>();

  private async tokenize(text: string): Promise<string[]> {
    // Ensure tokenizer is initialized before use
    try {
      await ensureTokenizerInitialized();
      return await tokenizeText(text);
    } catch (error) {
      console.error(
        "Tokenization failed, falling back to simple tokenization:",
        error
      );
      // Fallback to simple tokenization if BERT tokenizer fails
      return text
        .toLowerCase()
        .replace(/[^\w\s]/g, " ")
        .split(/\s+/)
        .filter((token) => token.length > 0);
    }
  }

  private async getTokenEmbeddings(tokens: string[]): Promise<number[][]> {
    if (tokens.length === 0) return [];

    // Check cache first
    const uncachedTokens: string[] = [];
    const cachedEmbeddings = new Map<string, number[]>();

    for (const token of tokens) {
      if (this.embeddingCache.has(token)) {
        cachedEmbeddings.set(token, this.embeddingCache.get(token)!);
      } else {
        uncachedTokens.push(token);
      }
    }

    console.log(
      `[BERT] Using ${cachedEmbeddings.size} cached embeddings, fetching ${uncachedTokens.length} new ones`
    );

    // Get embeddings for uncached tokens
    const newEmbeddings: number[][] = [];
    if (uncachedTokens.length > 0) {
      const startTime = Date.now();

      try {
        // Batch tokens to avoid too many API calls
        const batchSize = 100; // Process 100 tokens at a time

        for (let i = 0; i < uncachedTokens.length; i += batchSize) {
          const batch = uncachedTokens.slice(i, i + batchSize);
          console.log(
            `[BERT] Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(uncachedTokens.length / batchSize)} (${batch.length} tokens)`
          );

          const response = await getTogetherClient().embeddings.create({
            model: "togethercomputer/m2-bert-80M-8k-retrieval",
            input: batch,
          });

          // Cache the new embeddings
          batch.forEach((token, idx) => {
            const embedding = response.data[idx].embedding;
            this.embeddingCache.set(token, embedding);
            newEmbeddings.push(embedding);
          });
        }

        console.log(
          `[BERT] New embeddings retrieved in ${Date.now() - startTime}ms`
        );
      } catch (error) {
        console.error(`[BERT] Failed to get embeddings:`, error);
        throw error;
      }
    }

    // Return embeddings in the original order
    return tokens.map(
      (token) => cachedEmbeddings.get(token) || this.embeddingCache.get(token)!
    );
  }

  private calculateTokenSimilarity(
    embedding1: number[],
    embedding2: number[]
  ): number {
    const dotProduct = embedding1.reduce(
      (sum, val, i) => sum + val * embedding2[i],
      0
    );
    const magnitude1 = Math.sqrt(
      embedding1.reduce((sum, val) => sum + val * val, 0)
    );
    const magnitude2 = Math.sqrt(
      embedding2.reduce((sum, val) => sum + val * val, 0)
    );

    return dotProduct / (magnitude1 * magnitude2);
  }

  private async calculateBERTScore(
    generatedText: string,
    referenceText: string
  ): Promise<{
    precision: number;
    recall: number;
    f1: number;
  }> {
    const [genTokens, refTokens] = await Promise.all([
      this.tokenize(generatedText),
      this.tokenize(referenceText),
    ]);

    if (genTokens.length === 0 || refTokens.length === 0) {
      return { precision: 0, recall: 0, f1: 0 };
    }

    // Combine all tokens to get embeddings in one batch
    const allTokens = [...new Set([...genTokens, ...refTokens])];
    const tokenEmbeddings = await this.getTokenEmbeddings(allTokens);

    // Create a map for quick lookup
    const embeddingMap = new Map<string, number[]>();
    allTokens.forEach((token, idx) => {
      embeddingMap.set(token, tokenEmbeddings[idx]);
    });

    // Get embeddings for generated and reference tokens
    const genEmbeddings = genTokens.map((token) => embeddingMap.get(token)!);
    const refEmbeddings = refTokens.map((token) => embeddingMap.get(token)!);

    // Calculate precision: for each generated token, find max similarity with reference tokens
    let precisionSum = 0;
    for (const genEmb of genEmbeddings) {
      let maxSim = 0;
      for (const refEmb of refEmbeddings) {
        const sim = this.calculateTokenSimilarity(genEmb, refEmb);
        maxSim = Math.max(maxSim, sim);
      }
      precisionSum += maxSim;
    }
    const precision = precisionSum / genTokens.length;

    // Calculate recall: for each reference token, find max similarity with generated tokens
    let recallSum = 0;
    for (const refEmb of refEmbeddings) {
      let maxSim = 0;
      for (const genEmb of genEmbeddings) {
        const sim = this.calculateTokenSimilarity(genEmb, refEmb);
        maxSim = Math.max(maxSim, sim);
      }
      recallSum += maxSim;
    }
    const recall = recallSum / refTokens.length;

    // Calculate F1 score
    const f1 =
      precision + recall > 0
        ? (2 * (precision * recall)) / (precision + recall)
        : 0;

    return { precision, recall, f1 };
  }

  async evaluate(
    characterFile: TargetCharacterAttributes,
    adjectivesMap: Record<string, string[]>,
    generatedTweets: Record<string, string[]>,
    realTweets: string[]
  ): Promise<MetricResult> {
    const scores: Record<
      string,
      { precision: number; recall: number; f1: number }
    > = {};
    let totalF1 = 0;
    let count = 0;

    // Process adjectives in parallel batches for speed
    const adjectiveEntries = Object.entries(generatedTweets);
    const batchSize = 5; // Process 5 adjectives at a time

    for (let i = 0; i < adjectiveEntries.length; i += batchSize) {
      const batch = adjectiveEntries.slice(i, i + batchSize);
      console.log(
        `[BERT] Processing adjective batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(adjectiveEntries.length / batchSize)}`
      );

      const batchPromises = batch.map(async ([adjective, genTweets]) => {
        const realAdjectiveTweets = adjectivesMap[adjective] || [];

        if (realAdjectiveTweets.length === 0 || genTweets.length === 0) {
          return { adjective, score: null };
        }

        let adjPrecision = 0;
        let adjRecall = 0;
        let adjF1 = 0;
        let adjCount = 0;

        // Compare each generated tweet with each real tweet for this adjective
        for (const genTweet of genTweets) {
          for (const realTweet of realAdjectiveTweets) {
            const score = await this.calculateBERTScore(genTweet, realTweet);
            adjPrecision += score.precision;
            adjRecall += score.recall;
            adjF1 += score.f1;
            adjCount++;
          }
        }

        if (adjCount > 0) {
          return {
            adjective,
            score: {
              precision: adjPrecision / adjCount,
              recall: adjRecall / adjCount,
              f1: adjF1 / adjCount,
            },
          };
        }
        return { adjective, score: null };
      });

      const batchResults = await Promise.all(batchPromises);

      // Process results
      for (const result of batchResults) {
        if (result.score) {
          scores[result.adjective] = result.score;
          totalF1 += result.score.f1;
          count++;
        }
      }
    }

    const averageF1 = count > 0 ? totalF1 / count : 0;

    // Generate insights
    const insights: string[] = [];

    if (averageF1 < 0.6) {
      insights.push(
        "Low token-level similarity - generated tweets may use different vocabulary than real tweets"
      );
    }

    // Find adjectives with low precision or recall
    const lowPrecisionAdjs = Object.entries(scores)
      .filter(([_, score]) => score.precision < 0.5)
      .map(([adj, _]) => adj);

    const lowRecallAdjs = Object.entries(scores)
      .filter(([_, score]) => score.recall < 0.5)
      .map(([adj, _]) => adj);

    if (lowPrecisionAdjs.length > 0) {
      insights.push(
        `Adjectives with low precision (vocabulary mismatch): ${lowPrecisionAdjs.join(", ")}`
      );
    }

    if (lowRecallAdjs.length > 0) {
      insights.push(
        `Adjectives with low recall (missing key terms): ${lowRecallAdjs.join(", ")}`
      );
    }

    return {
      name: this.name,
      score: averageF1, // Use F1 as the main score
      details: {
        byAdjective: Object.fromEntries(
          Object.entries(scores).map(([adj, score]) => [adj, score.f1])
        ),
        components: {
          scores,
          averageF1,
          averagePrecision:
            Object.values(scores).reduce((sum, s) => sum + s.precision, 0) /
            count,
          averageRecall:
            Object.values(scores).reduce((sum, s) => sum + s.recall, 0) / count,
        },
      },
      insights,
    };
  }
}
