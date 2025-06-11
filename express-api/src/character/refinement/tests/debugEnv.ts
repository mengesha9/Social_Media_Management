import dotenv from "dotenv";

console.log("1. Before dotenv.config():");
console.log("TOGETHER_API_KEY =", process.env.TOGETHER_API_KEY);

dotenv.config();

console.log("\n2. After dotenv.config():");
console.log("TOGETHER_API_KEY =", process.env.TOGETHER_API_KEY);

// Now try importing a module that uses the API key
console.log("\n3. Importing module that uses API key...");
import("../newLoop/metrics/cosineSimilarityMetric.js")
  .then(() => {
    console.log("Module imported successfully");
  })
  .catch((error) => {
    console.log("Error importing module:", error.message);
  });
