# Creating Custom Evaluation Metrics

This guide explains how to create custom metrics for the character refinement evaluation system.

## Basic Structure

Every metric must implement the `EvaluationMetric` interface:

```typescript
import { EvaluationMetric, MetricResult } from "../evaluationMetrics";
import { TargetCharacterAttributes } from "../../../initial-creation/createInitialCharacterFileFromTweets";

export class YourCustomMetric implements EvaluationMetric {
  name = "Your Metric Name";
  weight = 0.2; // Weight in overall score (0-1)

  async evaluate(
    characterFile: TargetCharacterAttributes,
    adjectivesMap: Record<string, string[]>,
    generatedTweets: Record<string, string[]>,
    realTweets: string[]
  ): Promise<MetricResult> {
    // Your evaluation logic here

    return {
      name: this.name,
      score: 0.75, // Normalized score between 0-1
      details: {
        // Optional detailed breakdown
        byAdjective: {
          /* scores by adjective */
        },
        overall: 0.75,
        components: {
          /* any additional data */
        },
      },
      insights: [
        // Human-readable insights
        "Generated tweets lack specific feature X",
        "Consider improving aspect Y",
      ],
    };
  }
}
```

## Example: Readability Metric

```typescript
import { EvaluationMetric, MetricResult } from "../evaluationMetrics";
import { TargetCharacterAttributes } from "../../../initial-creation/createInitialCharacterFileFromTweets";

export class ReadabilityMetric implements EvaluationMetric {
  name = "Readability";
  weight = 0.15;

  private calculateFleschScore(text: string): number {
    // Simplified Flesch Reading Ease calculation
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    const words = text.split(/\s+/).filter((w) => w.length > 0);
    const syllables = words.reduce((sum, word) => {
      // Simple syllable counting (not perfect but good enough)
      return sum + Math.max(1, word.replace(/[^aeiouAEIOU]/g, "").length);
    }, 0);

    if (sentences.length === 0 || words.length === 0) return 0;

    const avgWordsPerSentence = words.length / sentences.length;
    const avgSyllablesPerWord = syllables / words.length;

    // Flesch Reading Ease formula
    const score =
      206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord;

    // Normalize to 0-1 range (Flesch scores typically range from 0-100)
    return Math.max(0, Math.min(100, score)) / 100;
  }

  async evaluate(
    characterFile: TargetCharacterAttributes,
    adjectivesMap: Record<string, string[]>,
    generatedTweets: Record<string, string[]>,
    realTweets: string[]
  ): Promise<MetricResult> {
    // Calculate readability for real tweets
    const realReadability = this.calculateFleschScore(realTweets.join(" "));

    // Calculate readability by adjective
    const adjectiveScores: Record<string, number> = {};
    for (const [adjective, tweets] of Object.entries(generatedTweets)) {
      const genReadability = this.calculateFleschScore(tweets.join(" "));
      const realAdjTweets = adjectivesMap[adjective] || [];
      const realAdjReadability = this.calculateFleschScore(
        realAdjTweets.join(" ")
      );

      // Score based on how close the readability is
      adjectiveScores[adjective] =
        1 - Math.abs(genReadability - realAdjReadability);
    }

    // Calculate overall readability
    const allGenerated = Object.values(generatedTweets).flat().join(" ");
    const genReadability = this.calculateFleschScore(allGenerated);
    const overallScore = 1 - Math.abs(genReadability - realReadability);

    // Generate insights
    const insights: string[] = [];
    if (genReadability < realReadability - 0.2) {
      insights.push(
        "Generated tweets are more complex than real tweets - consider simplifying"
      );
    } else if (genReadability > realReadability + 0.2) {
      insights.push(
        "Generated tweets are simpler than real tweets - consider more sophisticated language"
      );
    }

    return {
      name: this.name,
      score: overallScore,
      details: {
        byAdjective: adjectiveScores,
        overall: overallScore,
        components: {
          realReadability,
          generatedReadability: genReadability,
          difference: Math.abs(genReadability - realReadability),
        },
      },
      insights,
    };
  }
}
```

## Integration Steps

1. **Create your metric class** in the `metrics/` directory
2. **Import and add it** to the EvaluationRunner:

```typescript
import { ReadabilityMetric } from "./metrics/readabilityMetric";

const evaluationRunner = new EvaluationRunner({
  metrics: [
    new CosineSimilarityMetric(),
    new BERTScoreMetric(),
    new StyleConsistencyMetric(),
    new ReadabilityMetric(), // Your new metric
  ],
});
```

3. **Adjust weights** as needed to balance metric importance

## Best Practices

1. **Normalize scores** to 0-1 range for consistency
2. **Provide actionable insights** in the insights array
3. **Calculate by-adjective scores** when relevant
4. **Run expensive operations in parallel** when possible
5. **Cache results** if the same data might be evaluated multiple times
6. **Document your metric** with clear explanations of what it measures

## Available Metrics

- **CosineSimilarityMetric**: Semantic similarity using embeddings
- **BERTScoreMetric**: Token-level precision/recall/F1
- **StyleConsistencyMetric**: Writing style patterns
- **ReadabilityMetric**: (Example above) Text complexity
- **[Your Custom Metric]**: Add your own!

## Testing Your Metric

Use the test script to verify your metric works correctly:

```typescript
import { YourCustomMetric } from "./metrics/yourCustomMetric";

const metric = new YourCustomMetric();
const result = await metric.evaluate(
  characterFile,
  adjectivesMap,
  generatedTweets,
  realTweets
);

console.log("Score:", result.score);
console.log("Insights:", result.insights);
```
