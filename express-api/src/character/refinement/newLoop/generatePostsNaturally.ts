import Together from "together-ai";
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";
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

interface PostGenerationStrategy {
  type: "lore" | "knowledge" | "topic" | "style" | "mixed";
  context: string;
  guidance: string;
}

function selectGenerationStrategies(
  characterFile: TargetCharacterAttributes,
  count: number
): PostGenerationStrategy[] {
  const strategies: PostGenerationStrategy[] = [];

  // Mix different strategies for variety
  const strategyTypes = ["lore", "knowledge", "topic", "style", "mixed"];

  for (let i = 0; i < count; i++) {
    const strategyType = strategyTypes[
      i % strategyTypes.length
    ] as PostGenerationStrategy["type"];

    switch (strategyType) {
      case "lore":
        const randomLore =
          characterFile.lore[
            Math.floor(Math.random() * characterFile.lore.length)
          ];
        strategies.push({
          type: "lore",
          context: randomLore,
          guidance:
            "Share a thought or reflection related to this experience from your background",
        });
        break;

      case "knowledge":
        const randomKnowledge =
          characterFile.knowledge[
            Math.floor(Math.random() * characterFile.knowledge.length)
          ];
        strategies.push({
          type: "knowledge",
          context: randomKnowledge,
          guidance:
            "Share an insight or observation about this area of expertise",
        });
        break;

      case "topic":
        const randomTopic =
          characterFile.topics[
            Math.floor(Math.random() * characterFile.topics.length)
          ];
        strategies.push({
          type: "topic",
          context: randomTopic,
          guidance: "Share your perspective on this topic in your unique voice",
        });
        break;

      case "style":
        const styleGuidelines = [
          ...characterFile.style.post.slice(0, 2),
          ...characterFile.style.all.slice(0, 1),
        ].join("; ");
        strategies.push({
          type: "style",
          context: styleGuidelines,
          guidance: "Create a post following these specific style guidelines",
        });
        break;

      case "mixed":
        // Combine multiple elements
        const mixedContext = [
          characterFile.bio[
            Math.floor(Math.random() * characterFile.bio.length)
          ],
          characterFile.adjectives.slice(0, 3).join(", "),
          characterFile.topics[
            Math.floor(Math.random() * characterFile.topics.length)
          ],
        ].join(" | ");
        strategies.push({
          type: "mixed",
          context: mixedContext,
          guidance:
            "Create a post that naturally reflects these aspects of your personality",
        });
        break;
    }
  }

  return strategies;
}

function createNaturalPostPrompt(
  name: string,
  twitterUsername: string,
  characterFile: TargetCharacterAttributes,
  strategy: PostGenerationStrategy
): string {
  // Select 3-5 relevant example posts
  const examplePosts = characterFile.postExamples
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(5, characterFile.postExamples.length))
    .join("\n");

  return `You are ${name} (@${twitterUsername}). 

${characterFile.system}

Context for this post:
${strategy.context}

Guidance: ${strategy.guidance}

Your recent posts for reference:
${examplePosts}

Remember:
- Stay authentic to your voice and perspective
- Draw from your experiences and knowledge naturally
- Let your personality shine through
- Keep it concise (1-3 sentences, under 280 characters)
- No questions, brief statements only
- Use \\n\\n for line breaks if needed
- No emojis

Create a post that feels natural and authentic to who you are.

<response>
  <thought>Your internal thought process about what to share</thought>
  <post>Your actual post text</post>
</response>`;
}

export async function generatePostsNaturally(
  name: string,
  twitterUsername: string,
  characterFile: TargetCharacterAttributes,
  postsPerCategory: number = 5,
  totalCategories: number = 8
): Promise<Record<string, string[]>> {
  console.log(`[NaturalGen] === Starting Natural Post Generation ===`);
  console.log(`[NaturalGen] Character: ${name} (@${twitterUsername})`);
  console.log(
    `[NaturalGen] Generating ${postsPerCategory} posts for ${totalCategories} categories`
  );

  const strategies = selectGenerationStrategies(
    characterFile,
    postsPerCategory * totalCategories
  );

  const postsByCategory: Record<string, string[]> = {
    lore: [],
    knowledge: [],
    topic: [],
    style: [],
    mixed: [],
  };

  const batchSize = 5;

  for (let i = 0; i < strategies.length; i += batchSize) {
    const batch = strategies.slice(i, i + batchSize);
    const batchStartTime = Date.now();

    console.log(
      `[NaturalGen] Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(strategies.length / batchSize)}`
    );

    const batchPromises = batch.map(async (strategy, index) => {
      try {
        const prompt = createNaturalPostPrompt(
          name,
          twitterUsername,
          characterFile,
          strategy
        );

        const response = await getTogetherClient().chat.completions.create({
          model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
          temperature: 0.85,
          top_p: 0.9,
          frequency_penalty: 0.6,
          max_tokens: 500,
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
          const parsed = parsePostResponse(response.choices[0].message.content);
          if (parsed?.post) {
            return { type: strategy.type, post: parsed.post };
          }
          console.warn(
            `[NaturalGen] No valid post in response for ${strategy.type}`
          );
        }
        return null;
      } catch (error) {
        console.error(`[NaturalGen] Error generating post:`, error);
        return null;
      }
    });

    const results = await Promise.all(batchPromises);

    // Categorize results
    results.forEach((result) => {
      if (result && result.post && result.post.trim()) {
        postsByCategory[result.type].push(result.post);
      }
    });

    console.log(
      `[NaturalGen] Batch completed in ${Date.now() - batchStartTime}ms`
    );
  }

  // Log summary
  console.log(`\n[NaturalGen] === Generation Complete ===`);
  let totalPosts = 0;
  Object.entries(postsByCategory).forEach(([category, posts]) => {
    console.log(`[NaturalGen] ${category}: ${posts.length} posts`);
    totalPosts += posts.length;
  });
  console.log(`[NaturalGen] Total posts generated: ${totalPosts}`);

  // Ensure we have at least some posts
  if (totalPosts === 0) {
    console.error(`[NaturalGen] No posts were generated!`);
    // Generate some fallback posts
    postsByCategory["mixed"] = [
      "Sharing thoughts on innovation and progress.",
      "Building for the future, one step at a time.",
    ];
  }

  return postsByCategory;
}

function parsePostResponse(xmlResponse: string): {
  thought?: string;
  post?: string;
} | null {
  if (!xmlResponse) return null;

  const thoughtMatch = xmlResponse.match(/<thought>([\s\S]*?)<\/thought>/);
  const postMatch = xmlResponse.match(/<post>([\s\S]*?)<\/post>/);

  if (postMatch && postMatch[1]) {
    return {
      thought: thoughtMatch ? thoughtMatch[1].trim() : undefined,
      post: postMatch[1].trim(),
    };
  }

  return null;
}
