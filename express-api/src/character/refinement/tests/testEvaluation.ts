// Load environment variables BEFORE any other imports
import dotenv from "dotenv";
dotenv.config();

// Now import modules that use environment variables
import { EvaluationRunner } from "../newLoop/evaluationRunner";
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";

// Example test data
const mockCharacterFile: TargetCharacterAttributes = {
  bio: ["A test bio"], // bio should be an array of strings
  lore: ["Test lore"],
  style: {
    all: ["casual", "friendly"],
    chat: ["conversational"],
    post: ["concise", "engaging"],
  },
  adjectives: ["witty", "insightful", "technical"],
  topics: ["AI", "technology", "innovation"],
  knowledge: ["machine learning", "software development"],
  postExamples: ["Example post 1", "Example post 2"],
  messageExamples: [
    [
      // messageExamples is an array of arrays
      { name: "{{user1}}", content: { text: "Hello" } }, // changed 'user' to 'name'
      { name: "Test User", content: { text: "Hi there!" } },
    ],
  ],
  system: "You are a helpful AI assistant",
};

const mockAdjectivesMap = {
  witty: [
    "Just debugged my code by talking to it. It finally listened! 😂 #DevLife",
  ],
  insightful: [
    "The future of AI isn't about replacing humans, it's about amplifying human potential",
  ],
  technical: [
    "Implemented a new caching layer and reduced API response time by 60%. Redis FTW! 🚀",
  ],
};

const mockGeneratedTweets = {
  witty: [
    "My code works perfectly... on my machine. Ship it! 🚢 #DevHumor",
    "Debugging: Like being a detective in a crime movie where you're also the murderer",
  ],
  insightful: [
    "AI will transform how we work, not eliminate work itself",
    "The best technology disappears into the background and just works",
  ],
  technical: [
    "Just optimized our database queries. 10x performance improvement!",
    "Migrated to TypeScript. Type safety is a game changer",
  ],
};

const mockRealTweets = [
  "Just spent 3 hours debugging. The bug? A missing semicolon 😅",
  "AI isn't magic, it's math. Really, really complicated math.",
  "Deployed to production on Friday. I too like to live dangerously.",
  "The best code is no code. The second best is well-documented code.",
  "Machine learning is like teenage sex: everyone talks about it, nobody really knows how to do it",
];

async function testEvaluation() {
  console.log("🧪 Testing Multi-Metric Evaluation System\n");

  const evaluationRunner = new EvaluationRunner();

  console.log("Running comprehensive evaluation...");
  const result = await evaluationRunner.evaluate(
    mockCharacterFile,
    mockAdjectivesMap,
    mockGeneratedTweets,
    mockRealTweets
  );

  console.log("\n📊 EVALUATION RESULTS");
  console.log("=".repeat(50));
  console.log(`Overall Score: ${(result.overallScore * 100).toFixed(1)}%`);
  console.log("\n📈 Individual Metrics:");

  for (const metric of result.metrics) {
    console.log(`\n${metric.name}:`);
    console.log(`  Score: ${(metric.score * 100).toFixed(1)}%`);

    if (metric.details.byAdjective) {
      console.log("  By Adjective:");
      for (const [adj, score] of Object.entries(metric.details.byAdjective)) {
        console.log(`    - ${adj}: ${(score * 100).toFixed(1)}%`);
      }
    }

    if (metric.insights && metric.insights.length > 0) {
      console.log("  Insights:");
      for (const insight of metric.insights) {
        console.log(`    • ${insight}`);
      }
    }
  }

  console.log("\n🎯 Overall Recommendations:");
  for (const rec of result.recommendations) {
    console.log(`  • ${rec}`);
  }

  // Test backward compatibility
  console.log("\n\n🔄 Testing Backward Compatibility...");
  const compatResult = await evaluationRunner.evaluateCompatible(
    mockCharacterFile,
    mockAdjectivesMap,
    mockGeneratedTweets,
    mockRealTweets
  );

  console.log(
    "Legacy format cosine similarity:",
    compatResult.byAdjective.average.toFixed(3)
  );
  console.log(
    "Comprehensive evaluation available:",
    !!compatResult.comprehensiveEvaluation
  );

  console.log("\n✅ Test complete!");
}

// Run the test
testEvaluation().catch(console.error);
