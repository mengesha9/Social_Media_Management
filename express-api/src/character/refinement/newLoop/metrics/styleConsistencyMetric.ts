import { TargetCharacterAttributes } from "../../../initial-creation/createInitialCharacterFileFromTweets";
import { EvaluationMetric, MetricResult } from "../evaluationMetrics";

interface StyleFeatures {
  avgLength: number;
  avgWordCount: number;
  hashtagRate: number;
  mentionRate: number;
  emojiRate: number;
  punctuationRate: number;
  capitalRate: number;
  questionRate: number;
  exclamationRate: number;
  urlRate: number;
}

export class StyleConsistencyMetric implements EvaluationMetric {
  name = "Style Consistency";
  weight = 0.3; // Balance with other metrics

  private extractStyleFeatures(tweets: string[]): StyleFeatures {
    if (tweets.length === 0) {
      return {
        avgLength: 0,
        avgWordCount: 0,
        hashtagRate: 0,
        mentionRate: 0,
        emojiRate: 0,
        punctuationRate: 0,
        capitalRate: 0,
        questionRate: 0,
        exclamationRate: 0,
        urlRate: 0,
      };
    }

    let totalLength = 0;
    let totalWords = 0;
    let hashtagCount = 0;
    let mentionCount = 0;
    let emojiCount = 0;
    let punctuationCount = 0;
    let capitalCount = 0;
    let questionCount = 0;
    let exclamationCount = 0;
    let urlCount = 0;

    // Emoji regex pattern
    const emojiRegex =
      /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu;

    for (const tweet of tweets) {
      totalLength += tweet.length;
      totalWords += tweet.split(/\s+/).length;

      // Count features
      hashtagCount += (tweet.match(/#\w+/g) || []).length;
      mentionCount += (tweet.match(/@\w+/g) || []).length;
      emojiCount += (tweet.match(emojiRegex) || []).length;
      punctuationCount += (tweet.match(/[.,!?;:'"()-]/g) || []).length;
      urlCount += (tweet.match(/https?:\/\/\S+/g) || []).length;

      // Count capital letters (excluding first letter of sentences and proper nouns)
      const words = tweet.split(/\s+/);
      for (let i = 0; i < words.length; i++) {
        if (
          words[i].length > 1 &&
          !words[i].startsWith("@") &&
          !words[i].startsWith("#")
        ) {
          capitalCount += (words[i].substring(1).match(/[A-Z]/g) || []).length;
        }
      }

      if (tweet.includes("?")) questionCount++;
      if (tweet.includes("!")) exclamationCount++;
    }

    const tweetCount = tweets.length;

    return {
      avgLength: totalLength / tweetCount,
      avgWordCount: totalWords / tweetCount,
      hashtagRate: hashtagCount / tweetCount,
      mentionRate: mentionCount / tweetCount,
      emojiRate: emojiCount / tweetCount,
      punctuationRate: punctuationCount / totalLength,
      capitalRate: capitalCount / totalLength,
      questionRate: questionCount / tweetCount,
      exclamationRate: exclamationCount / tweetCount,
      urlRate: urlCount / tweetCount,
    };
  }

  private calculateFeatureSimilarity(
    real: StyleFeatures,
    generated: StyleFeatures
  ): number {
    // Calculate similarity for each feature (1 - normalized difference)
    const features = [
      { name: "avgLength", weight: 0.15 },
      { name: "avgWordCount", weight: 0.15 },
      { name: "hashtagRate", weight: 0.1 },
      { name: "mentionRate", weight: 0.1 },
      { name: "emojiRate", weight: 0.1 },
      { name: "punctuationRate", weight: 0.1 },
      { name: "capitalRate", weight: 0.1 },
      { name: "questionRate", weight: 0.1 },
      { name: "exclamationRate", weight: 0.05 },
      { name: "urlRate", weight: 0.05 },
    ];

    let totalSimilarity = 0;

    for (const feature of features) {
      const realValue = real[feature.name as keyof StyleFeatures];
      const genValue = generated[feature.name as keyof StyleFeatures];

      // Calculate normalized difference
      const maxValue = Math.max(realValue, genValue, 1); // Avoid division by zero
      const similarity = 1 - Math.abs(realValue - genValue) / maxValue;

      totalSimilarity += similarity * feature.weight;
    }

    return totalSimilarity;
  }

  async evaluate(
    characterFile: TargetCharacterAttributes,
    adjectivesMap: Record<string, string[]>,
    generatedTweets: Record<string, string[]>,
    realTweets: string[]
  ): Promise<MetricResult> {
    // Extract style features from real tweets
    const realFeatures = this.extractStyleFeatures(realTweets);

    // Calculate style consistency for each adjective
    const adjectiveScores: Record<string, number> = {};
    const adjectiveFeatures: Record<
      string,
      { real: StyleFeatures; generated: StyleFeatures }
    > = {};

    for (const [adjective, genTweets] of Object.entries(generatedTweets)) {
      const realAdjectiveTweets = adjectivesMap[adjective] || [];

      if (realAdjectiveTweets.length > 0 && genTweets.length > 0) {
        const realAdjFeatures = this.extractStyleFeatures(realAdjectiveTweets);
        const genAdjFeatures = this.extractStyleFeatures(genTweets);

        adjectiveScores[adjective] = this.calculateFeatureSimilarity(
          realAdjFeatures,
          genAdjFeatures
        );
        adjectiveFeatures[adjective] = {
          real: realAdjFeatures,
          generated: genAdjFeatures,
        };
      }
    }

    // Calculate overall style consistency
    const allGeneratedTweets = Object.values(generatedTweets).flat();
    const generatedFeatures = this.extractStyleFeatures(allGeneratedTweets);
    const overallScore = this.calculateFeatureSimilarity(
      realFeatures,
      generatedFeatures
    );

    // Generate insights
    const insights: string[] = [];

    // Length insights
    if (Math.abs(realFeatures.avgLength - generatedFeatures.avgLength) > 30) {
      insights.push(
        `Tweet length mismatch: real avg ${realFeatures.avgLength.toFixed(0)} chars vs generated ${generatedFeatures.avgLength.toFixed(0)} chars`
      );
    }

    // Feature usage insights
    if (
      Math.abs(realFeatures.hashtagRate - generatedFeatures.hashtagRate) > 0.5
    ) {
      insights.push(
        `Hashtag usage differs: real ${realFeatures.hashtagRate.toFixed(1)} per tweet vs generated ${generatedFeatures.hashtagRate.toFixed(1)}`
      );
    }

    if (Math.abs(realFeatures.emojiRate - generatedFeatures.emojiRate) > 0.3) {
      insights.push(
        `Emoji usage differs: real ${realFeatures.emojiRate.toFixed(1)} per tweet vs generated ${generatedFeatures.emojiRate.toFixed(1)}`
      );
    }

    // Punctuation style
    if (
      realFeatures.questionRate > 0.2 &&
      generatedFeatures.questionRate < 0.1
    ) {
      insights.push(
        "Real tweets use more questions - consider adding more interrogative style"
      );
    }

    if (
      realFeatures.exclamationRate > 0.3 &&
      generatedFeatures.exclamationRate < 0.15
    ) {
      insights.push(
        "Real tweets are more exclamatory - consider adding more enthusiasm"
      );
    }

    return {
      name: this.name,
      score: overallScore,
      details: {
        byAdjective: adjectiveScores,
        overall: overallScore,
        components: {
          realFeatures,
          generatedFeatures,
          adjectiveFeatures,
          featureDifferences: {
            lengthDiff: Math.abs(
              realFeatures.avgLength - generatedFeatures.avgLength
            ),
            wordCountDiff: Math.abs(
              realFeatures.avgWordCount - generatedFeatures.avgWordCount
            ),
            hashtagDiff: Math.abs(
              realFeatures.hashtagRate - generatedFeatures.hashtagRate
            ),
            emojiDiff: Math.abs(
              realFeatures.emojiRate - generatedFeatures.emojiRate
            ),
            punctuationDiff: Math.abs(
              realFeatures.punctuationRate - generatedFeatures.punctuationRate
            ),
          },
        },
      },
      insights,
    };
  }
}
