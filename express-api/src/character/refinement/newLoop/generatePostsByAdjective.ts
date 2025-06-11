import Together from "together-ai";
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";
import postPrompt from "../prompts/post-prompt";
import { POST_GENERATION_SYSTEM_PROMPT } from "../prompts/system-prompt";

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

const config = {
  model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
  max_tokens: 5000,
  temperature: 0.9,
  top_p: 0.85,
  frequency_penalty: 0.75,
};

export async function generatePostsByAdjective(
  name: string,
  twitterUsername: string,
  characterFile: TargetCharacterAttributes,
  adjectivesMap: Record<string, string[]>
) {
  console.log(`[PostGen] === Starting Post Generation ===`);
  console.log(`[PostGen] Adjectives: ${characterFile.adjectives.join(", ")}`);
  const postsPerAdjective = 2; // Reduced from 5 to speed up
  const batchSize = 5; // Process 5 adjectives at a time

  let allGeneratedTweets: Record<string, string[]> = {};
  const adjectiveList = characterFile.adjectives;

  // Process adjectives in batches
  for (let i = 0; i < adjectiveList.length; i += batchSize) {
    const batch = adjectiveList.slice(i, i + batchSize);
    const batchStartTime = Date.now();
    console.log(
      `\n[PostGen] Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(adjectiveList.length / batchSize)} (adjectives: ${batch.join(", ")})`
    );

    const batchPromises = batch.map(async (adjective) => {
      const adjectiveTweets = adjectivesMap[adjective] || [];
      const numTweets = adjectiveTweets.length;
      console.log(
        `[PostGen] Adjective '${adjective}' has ${numTweets} example tweets, generating ${postsPerAdjective} posts`
      );

      if (numTweets === 0) {
        console.warn(
          `[PostGen] Warning: No example tweets for adjective '${adjective}', skipping`
        );
        return { adjective, posts: [] };
      }

      try {
        const postPromises = Array(postsPerAdjective)
          .fill(null)
          .map(async (_, index) => {
            const postStartTime = Date.now();
            const { prompt } = postPrompt({
              name,
              twitterUsername,
              character: characterFile,
              adjective,
              adjectiveExamples: adjectiveTweets,
            });

            const result = await makeTogetherRequest(prompt);
            console.log(
              `[PostGen] Generated post ${index + 1}/${postsPerAdjective} for '${adjective}' in ${Date.now() - postStartTime}ms`
            );
            return result;
          });

        const posts = await Promise.all(postPromises);
        return { adjective, posts };
      } catch (error) {
        console.error(
          `[PostGen] Error generating posts for '${adjective}':`,
          error
        );
        return { adjective, posts: [] };
      }
    });

    const batchResults = await Promise.all(batchPromises);
    const batchEndTime = Date.now();
    console.log(
      `[PostGen] Batch completed in ${batchEndTime - batchStartTime}ms`
    );

    // Aggregate results
    for (const { adjective, posts } of batchResults) {
      if (posts.length > 0) {
        allGeneratedTweets[adjective] = posts;
      }
    }
  }

  console.log(`\n[PostGen] === Post Generation Complete ===`);
  console.log(
    `[PostGen] Generated posts for ${Object.keys(allGeneratedTweets).length} adjectives`
  );
  console.log(
    `[PostGen] Total posts generated: ${Object.values(allGeneratedTweets).flat().length}`
  );

  return allGeneratedTweets;
}

function parsePostResponse(xmlResponse: string): {
  thought?: string;
  post?: string;
  imagePrompt?: string;
} | null {
  if (!xmlResponse) return null;

  // Find the main XML block (e.g., <response>...</response>)
  const xmlBlockMatch = xmlResponse.match(/<(\w+)>([\s\S]*?)<\/\1>/);
  if (!xmlBlockMatch) {
    console.warn("Could not find XML block in response");
    return null;
  }

  const xmlContent = xmlBlockMatch[2];
  const result: { [key: string]: any } = {};

  // Regex to find <key>value</key> patterns
  const tagPattern = /<([\w-]+)>([\s\S]*?)<\/([\w-]+)>/g;
  let match;

  while ((match = tagPattern.exec(xmlContent)) !== null) {
    // Ensure opening and closing tags match
    if (match[1] === match[3]) {
      const key = match[1];
      const value = match[2]
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .trim();

      result[key] = value;
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}

async function makeTogetherRequest(prompt: string): Promise<string> {
  const maxRetries = 3;
  const retryDelay = 1000; // 1 second

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await getTogetherClient().chat.completions.create({
        model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
        temperature: 0.9,
        top_p: 0.85,
        frequency_penalty: 0.75,
        max_tokens: 3000,
        messages: [
          {
            role: "system",
            content: POST_GENERATION_SYSTEM_PROMPT,
          },
          {
            role: "user",
            content: prompt,
          },
        ],
      });

      if (response.choices[0].message?.content) {
        const parsedPost = parsePostResponse(
          response.choices[0].message.content
        );
        if (parsedPost && parsedPost.post) {
          return parsedPost.post;
        }
        throw new Error("No valid post in response");
      }
      throw new Error("No message content in response");
    } catch (error) {
      console.warn(`[PostGen] Attempt ${attempt}/${maxRetries} failed:`, error);
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
      } else {
        throw error;
      }
    }
  }
  throw new Error("All retry attempts failed");
}
