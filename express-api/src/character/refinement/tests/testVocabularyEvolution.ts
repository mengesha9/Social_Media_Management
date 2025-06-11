// Load environment variables
import dotenv from "dotenv";
dotenv.config();

import { evolveVocabulary } from "../utils/vocabularyEvolution";
import { AdjectivePerformanceReport } from "../utils/analyzeAdjectivePerformance";
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";

// Mock data for testing
const mockCharacterFile: TargetCharacterAttributes = {
  bio: ["Tech entrepreneur"],
  lore: ["Founded 3 startups"],
  style: {
    all: ["casual", "friendly"],
    chat: ["conversational"],
    post: ["concise", "engaging"],
  },
  adjectives: [
    "innovative", // good performer
    "analytical", // good performer
    "confident", // poor performer
    "assertive", // poor performer
    "charismatic", // poor performer
    "visionary", // good performer
    "pragmatic", // moderate performer
  ],
  topics: ["AI", "startups", "innovation"],
  knowledge: ["machine learning", "business strategy"],
  postExamples: ["Building the future of AI"],
  messageExamples: [],
  system: "You are a tech entrepreneur",
};

const mockPerformanceReports: AdjectivePerformanceReport[] = [
  {
    adjective: "innovative",
    averageScore: 0.85,
    scores: [0.82, 0.85, 0.88],
    trend: "improving",
    recommendation: "keep",
    insights: ["Strong performance"],
  },
  {
    adjective: "analytical",
    averageScore: 0.78,
    scores: [0.75, 0.78, 0.81],
    trend: "improving",
    recommendation: "keep",
    insights: ["Good performance"],
  },
  {
    adjective: "confident",
    averageScore: 0.12,
    scores: [0.15, 0.12, 0.09],
    trend: "declining",
    recommendation: "remove",
    insights: ["Consistently poor performance"],
  },
  {
    adjective: "assertive",
    averageScore: 0.11,
    scores: [0.13, 0.11, 0.09],
    trend: "declining",
    recommendation: "remove",
    insights: ["Consistently poor performance"],
  },
  {
    adjective: "charismatic",
    averageScore: 0.16,
    scores: [0.18, 0.16, 0.14],
    trend: "declining",
    recommendation: "remove",
    insights: ["Consistently poor performance"],
  },
  {
    adjective: "visionary",
    averageScore: 0.82,
    scores: [0.8, 0.82, 0.84],
    trend: "stable",
    recommendation: "keep",
    insights: ["Strong performance"],
  },
  {
    adjective: "pragmatic",
    averageScore: 0.55,
    scores: [0.52, 0.55, 0.58],
    trend: "improving",
    recommendation: "keep",
    insights: ["Moderate performance"],
  },
];

const mockHighPerformingPosts = [
  "Excited to share our latest AI breakthrough - making technology accessible to everyone!",
  "Data-driven insights are transforming how we build products. Here's what we learned...",
  "The future of work is collaborative. Building tools that empower teams to innovate together.",
  "Just shipped a feature that reduces processing time by 80%. Engineering excellence matters.",
  "Sustainability isn't just a buzzword - it's core to how we build technology for tomorrow.",
];

const mockRealTweets = [
  "Building sustainable tech solutions for a better tomorrow",
  "Our team just hit a major milestone! Grateful for the journey",
  "Data shows 3x improvement in user engagement. Here's how we did it",
  "Innovation happens when diverse perspectives come together",
  "Launching our new platform next week. Years of work coming to fruition!",
];

async function testVocabularyEvolution() {
  console.log("🧪 Testing Vocabulary Evolution System\n");

  console.log("Initial State:");
  console.log(
    `Adjectives (${mockCharacterFile.adjectives.length}): ${mockCharacterFile.adjectives.join(", ")}`
  );
  console.log("\nPerformance Summary:");
  mockPerformanceReports.forEach((report) => {
    console.log(
      `  ${report.adjective}: ${(report.averageScore * 100).toFixed(1)}% (${report.recommendation})`
    );
  });

  console.log("\n📊 Running Vocabulary Evolution...\n");

  try {
    const result = await evolveVocabulary(
      mockCharacterFile,
      mockPerformanceReports,
      mockHighPerformingPosts,
      mockRealTweets
    );

    console.log("✅ Evolution Results:");
    console.log(
      `\nRemoved (${result.removedAdjectives.length}): ${result.removedAdjectives.join(", ")}`
    );
    console.log(
      `Added (${result.addedAdjectives.length}): ${result.addedAdjectives.join(", ")}`
    );
    console.log(
      `\nFinal Adjectives (${result.finalAdjectives.length}): ${result.finalAdjectives.join(", ")}`
    );

    console.log("\n📈 Insights:");
    result.evolutionInsights.forEach((insight) =>
      console.log(`  - ${insight}`)
    );

    // Calculate improvement
    const avgBefore =
      mockPerformanceReports.reduce((sum, r) => sum + r.averageScore, 0) /
      mockPerformanceReports.length;
    const avgAfterEstimate =
      mockPerformanceReports
        .filter((r) => result.finalAdjectives.includes(r.adjective))
        .reduce((sum, r) => sum + r.averageScore, 0) /
      result.finalAdjectives.length;

    console.log(`\n📊 Estimated Performance Impact:`);
    console.log(`  Before: ${(avgBefore * 100).toFixed(1)}%`);
    console.log(
      `  After: ${(avgAfterEstimate * 100).toFixed(1)}% (excluding new adjectives)`
    );
    console.log(
      `  Improvement: +${((avgAfterEstimate - avgBefore) * 100).toFixed(1)}%`
    );
  } catch (error) {
    console.error("❌ Test failed:", error);
  }
}

// Run the test
testVocabularyEvolution().catch(console.error);
