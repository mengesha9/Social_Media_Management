import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";

// Base interface for all evaluation metrics
export interface EvaluationMetric {
  name: string;
  weight: number; // Weight for this metric in the overall score (0-1)
  evaluate(
    characterFile: TargetCharacterAttributes,
    adjectivesMap: Record<string, string[]>,
    generatedTweets: Record<string, string[]>,
    realTweets: string[]
  ): Promise<MetricResult>;
}

// Result structure for each metric
export interface MetricResult {
  name: string;
  score: number; // Normalized score between 0-1
  details: {
    byAdjective?: Record<string, number>;
    overall?: number;
    components?: Record<string, any>;
    error?: string; // Add error property for failed metrics
  };
  insights: string[]; // Human-readable insights from this metric
}

// Overall evaluation result combining all metrics
export interface EvaluationResult {
  overallScore: number; // Weighted average of all metrics
  metrics: MetricResult[];
  recommendations: string[];
}

// Configuration for the evaluation system
export interface EvaluationConfig {
  metrics: EvaluationMetric[];
  normalizeScores?: boolean;
}
