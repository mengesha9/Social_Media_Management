import { EvaluationDataEntry } from "../newLoop/refineCharacterFile";

export interface AdjectivePerformanceReport {
  adjective: string;
  averageScore: number;
  scores: number[];
  trend: "improving" | "declining" | "stable";
  recommendation: "keep" | "refine" | "remove" | "merge";
  insights: string[];
}

export function analyzeAdjectivePerformance(
  evaluationData: EvaluationDataEntry[]
): {
  reports: AdjectivePerformanceReport[];
  overallInsights: string[];
  suggestedMerges: Array<{ adjectives: string[]; reason: string }>;
} {
  const adjectiveScores: Record<string, number[]> = {};

  // Collect scores for each adjective across all iterations
  evaluationData.forEach((evalEntry) => {
    // Get cosine similarity scores as primary metric
    const cosinemetric = evalEntry.initEvaluation.metrics.find(
      (m: any) => m.name === "Cosine Similarity"
    );

    if (cosinemetric?.details.byAdjective) {
      Object.entries(cosinemetric.details.byAdjective).forEach(
        ([adj, score]) => {
          if (!adjectiveScores[adj]) {
            adjectiveScores[adj] = [];
          }
          adjectiveScores[adj].push(score as number);
        }
      );
    }
  });

  // Analyze each adjective
  const reports: AdjectivePerformanceReport[] = [];
  const poorPerformers: string[] = [];
  const excellentPerformers: string[] = [];

  Object.entries(adjectiveScores).forEach(([adjective, scores]) => {
    const averageScore = scores.reduce((a, b) => a + b, 0) / scores.length;

    // Determine trend
    let trend: "improving" | "declining" | "stable" = "stable";
    if (scores.length > 1) {
      const firstHalf = scores.slice(0, Math.floor(scores.length / 2));
      const secondHalf = scores.slice(Math.floor(scores.length / 2));
      const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
      const secondAvg =
        secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

      if (secondAvg > firstAvg + 0.1) trend = "improving";
      else if (secondAvg < firstAvg - 0.1) trend = "declining";
    }

    // Determine recommendation
    let recommendation: "keep" | "refine" | "remove" | "merge" = "keep";
    const insights: string[] = [];

    if (averageScore < 0.2) {
      recommendation = "remove";
      insights.push("Consistently poor performance across iterations");
      poorPerformers.push(adjective);
    } else if (averageScore < 0.4) {
      recommendation = "merge";
      insights.push(
        "Low performance suggests this trait might be better combined with others"
      );
      poorPerformers.push(adjective);
    } else if (averageScore < 0.6 && trend === "declining") {
      recommendation = "refine";
      insights.push(
        "Moderate performance with declining trend needs attention"
      );
    } else if (averageScore > 0.8) {
      excellentPerformers.push(adjective);
      insights.push("Excellent performance - well-captured trait");
    }

    if (trend === "improving") {
      insights.push("Shows improvement across iterations");
    } else if (trend === "declining") {
      insights.push("Performance declining - may need different approach");
    }

    reports.push({
      adjective,
      averageScore,
      scores,
      trend,
      recommendation,
      insights,
    });
  });

  // Sort by average score
  reports.sort((a, b) => b.averageScore - a.averageScore);

  // Generate overall insights
  const overallInsights: string[] = [];

  if (poorPerformers.length > 5) {
    overallInsights.push(
      `High number of poor-performing adjectives (${poorPerformers.length}) suggests over-segmentation of personality traits`
    );
  }

  if (excellentPerformers.length < 3) {
    overallInsights.push(
      "Few high-performing adjectives - consider focusing on core traits"
    );
  }

  const avgOverall =
    reports.reduce((sum, r) => sum + r.averageScore, 0) / reports.length;
  if (avgOverall < 0.5) {
    overallInsights.push(
      "Overall low performance suggests need for fundamental approach changes"
    );
  }

  // Suggest merges for similar low-performing adjectives
  const suggestedMerges: Array<{ adjectives: string[]; reason: string }> = [];

  // Group similar adjectives that perform poorly
  const similarityGroups = [
    ["confident", "assertive", "decisive"],
    ["innovative", "creative", "visionary"],
    ["analytical", "pragmatic", "solution-focused"],
    ["collaborative", "supportive", "team-oriented"],
  ];

  similarityGroups.forEach((group) => {
    const poorInGroup = group.filter((adj) =>
      reports.find((r) => r.adjective === adj && r.recommendation === "merge")
    );

    if (poorInGroup.length >= 2) {
      suggestedMerges.push({
        adjectives: poorInGroup,
        reason: "Similar traits with poor individual performance",
      });
    }
  });

  return {
    reports,
    overallInsights,
    suggestedMerges,
  };
}

export function generateAdjectiveReport(
  analysis: ReturnType<typeof analyzeAdjectivePerformance>
): string {
  let report = "# Adjective Performance Analysis\n\n";

  report += "## Overall Insights\n";
  analysis.overallInsights.forEach((insight) => {
    report += `- ${insight}\n`;
  });
  report += "\n";

  report += "## Top Performers\n";
  analysis.reports
    .filter((r) => r.averageScore > 0.7)
    .slice(0, 5)
    .forEach((r) => {
      report += `- **${r.adjective}**: ${(r.averageScore * 100).toFixed(1)}% (${r.trend})\n`;
    });
  report += "\n";

  report += "## Need Improvement\n";
  analysis.reports
    .filter((r) => r.recommendation !== "keep")
    .forEach((r) => {
      report += `- **${r.adjective}**: ${(r.averageScore * 100).toFixed(1)}% - ${r.recommendation}\n`;
      r.insights.forEach((insight) => {
        report += `  - ${insight}\n`;
      });
    });
  report += "\n";

  if (analysis.suggestedMerges.length > 0) {
    report += "## Suggested Merges\n";
    analysis.suggestedMerges.forEach((merge) => {
      report += `- Merge: ${merge.adjectives.join(", ")}\n`;
      report += `  Reason: ${merge.reason}\n`;
    });
  }

  return report;
}
