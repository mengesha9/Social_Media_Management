import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";
import {
  EvaluationMetric,
  EvaluationResult,
  MetricResult,
  EvaluationConfig,
} from "./evaluationMetrics";
import { CosineSimilarityMetric } from "./metrics/cosineSimilarityMetric";
import { BERTScoreMetric } from "./metrics/bertScoreMetric";
import { StyleConsistencyMetric } from "./metrics/styleConsistencyMetric";

export class EvaluationRunner {
  private config: EvaluationConfig;

  constructor(config?: Partial<EvaluationConfig>) {
    // Default configuration with all metrics
    this.config = {
      metrics: [
        new CosineSimilarityMetric(),
        new BERTScoreMetric(),
        new StyleConsistencyMetric(),
      ],
      normalizeScores: true,
      ...config,
    };
  }

  async evaluate(
    characterFile: TargetCharacterAttributes,
    adjectivesMap: Record<string, string[]>,
    generatedTweets: Record<string, string[]>,
    realTweets: string[]
  ): Promise<EvaluationResult> {
    console.log(
      `[EvaluationRunner] Starting evaluation with ${this.config.metrics.length} metrics`
    );
    const evaluationStartTime = Date.now();

    // Run all metrics in parallel for efficiency
    const metricPromises = this.config.metrics.map(async (metric) => {
      const metricStartTime = Date.now();
      console.log(
        `[EvaluationRunner] Starting metric: ${metric.name} (weight: ${metric.weight})`
      );

      try {
        const result = await metric.evaluate(
          characterFile,
          adjectivesMap,
          generatedTweets,
          realTweets
        );

        const metricEndTime = Date.now();
        console.log(
          `[EvaluationRunner] ${metric.name} completed in ${metricEndTime - metricStartTime}ms with score: ${result.score.toFixed(4)}`
        );

        return result;
      } catch (error) {
        const metricEndTime = Date.now();
        console.error(
          `[EvaluationRunner] ${metric.name} failed after ${metricEndTime - metricStartTime}ms:`,
          error
        );
        // Return a failed metric result instead of throwing
        return {
          name: metric.name,
          score: 0,
          details: {
            error: error instanceof Error ? error.message : "Unknown error",
          },
          insights: [
            `${metric.name} failed to evaluate: ${error instanceof Error ? error.message : "Unknown error"}`,
          ],
        } as MetricResult;
      }
    });

    console.log(
      `[EvaluationRunner] Waiting for all ${metricPromises.length} metrics to complete...`
    );
    const metricResults = await Promise.all(metricPromises);
    console.log(
      `[EvaluationRunner] All metrics completed in ${Date.now() - evaluationStartTime}ms`
    );

    // Filter out failed metrics for scoring
    const successfulResults = metricResults.filter(
      (result) => !result.details.error
    );
    console.log(
      `[EvaluationRunner] ${successfulResults.length}/${metricResults.length} metrics succeeded`
    );

    // Calculate weighted overall score
    let totalWeightedScore = 0;
    let totalWeight = 0;

    for (let i = 0; i < metricResults.length; i++) {
      const result = metricResults[i];
      const metric = this.config.metrics[i];

      // Skip failed metrics
      if (result.details.error) {
        console.warn(
          `[EvaluationRunner] Skipping failed metric ${result.name} in score calculation`
        );
        continue;
      }

      totalWeightedScore += result.score * metric.weight;
      totalWeight += metric.weight;
    }

    const overallScore = totalWeight > 0 ? totalWeightedScore / totalWeight : 0;
    console.log(
      `[EvaluationRunner] Overall weighted score: ${overallScore.toFixed(4)}`
    );

    // Compile recommendations from all metrics
    const recommendations: string[] = [];

    // Add metric-specific insights as recommendations
    for (const result of metricResults) {
      if (result.insights) {
        recommendations.push(...result.insights);
      }
    }

    // Add overall recommendations based on scores
    if (overallScore < 0.4) {
      recommendations.unshift(
        "Overall similarity is low - significant improvements needed across all metrics"
      );
    } else if (overallScore < 0.6) {
      recommendations.unshift(
        "Moderate similarity - focus on improving the lowest-scoring metrics"
      );
    } else if (overallScore > 0.8) {
      recommendations.unshift(
        "High similarity achieved - minor refinements may still improve authenticity"
      );
    }

    // Find the weakest metric
    const weakestMetric = metricResults.reduce((min, curr) =>
      curr.score < min.score ? curr : min
    );

    if (weakestMetric.score < 0.5) {
      recommendations.push(
        `Priority: Focus on improving ${weakestMetric.name} (score: ${weakestMetric.score.toFixed(3)})`
      );
    }

    console.log(
      `[EvaluationRunner] Evaluation complete with ${recommendations.length} recommendations`
    );

    return {
      overallScore,
      metrics: metricResults,
      recommendations,
    };
  }

  // Helper method to get evaluation in the old format for backward compatibility
  async evaluateCompatible(
    characterFile: TargetCharacterAttributes,
    adjectivesMap: Record<string, string[]>,
    generatedTweets: Record<string, string[]>,
    realTweets: string[]
  ) {
    const result = await this.evaluate(
      characterFile,
      adjectivesMap,
      generatedTweets,
      realTweets
    );

    // Find cosine similarity metric result
    const cosineResult = result.metrics.find(
      (m) => m.name === "Cosine Similarity"
    );

    if (
      cosineResult &&
      cosineResult.details.byAdjective &&
      cosineResult.details.overall !== undefined
    ) {
      return {
        byAdjective: {
          average:
            cosineResult.details.components?.averageByAdjective ||
            cosineResult.score,
          invidial: cosineResult.details.byAdjective,
        },
        overall: cosineResult.details.overall,
        // Add new comprehensive evaluation data
        comprehensiveEvaluation: result,
      };
    }

    // Fallback if cosine similarity not found
    return {
      byAdjective: {
        average: result.overallScore,
        invidial: {},
      },
      overall: result.overallScore,
      comprehensiveEvaluation: result,
    };
  }

  // Method to update metric weights dynamically
  updateMetricWeights(weights: Record<string, number>) {
    for (const metric of this.config.metrics) {
      if (weights[metric.name] !== undefined) {
        metric.weight = weights[metric.name];
      }
    }
  }

  // Method to add or remove metrics
  addMetric(metric: EvaluationMetric) {
    this.config.metrics.push(metric);
  }

  removeMetric(metricName: string) {
    this.config.metrics = this.config.metrics.filter(
      (m) => m.name !== metricName
    );
  }
}
