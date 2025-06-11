/**
 * Converts between natural generation format (by category) and adjective-based format
 * This ensures compatibility with existing evaluation metrics
 */

export function convertNaturalToAdjective(
  naturalPosts: Record<string, string[]>,
  adjectives: string[]
): Record<string, string[]> {
  const adjectivePosts: Record<string, string[]> = {};

  // Filter out empty categories
  const allPosts = Object.values(naturalPosts)
    .flat()
    .filter((post) => post && post.trim().length > 0);

  if (allPosts.length === 0) {
    console.warn("[Convert] No posts to distribute across adjectives");
    // Return empty arrays for all adjectives
    adjectives.forEach((adj) => {
      adjectivePosts[adj] = [];
    });
    return adjectivePosts;
  }

  // Ensure at least 1 post per adjective by repeating posts if necessary
  const minPostsPerAdjective = Math.max(
    1,
    Math.floor(allPosts.length / adjectives.length)
  );
  const extraPosts = allPosts.length % adjectives.length;

  let postIndex = 0;
  adjectives.forEach((adjective, idx) => {
    adjectivePosts[adjective] = [];

    // Each adjective gets at least minPostsPerAdjective posts
    const postsForThisAdjective =
      minPostsPerAdjective + (idx < extraPosts ? 1 : 0);

    for (let i = 0; i < postsForThisAdjective; i++) {
      if (postIndex < allPosts.length) {
        adjectivePosts[adjective].push(allPosts[postIndex]);
        postIndex++;
      } else {
        // If we run out of posts, repeat from the beginning
        adjectivePosts[adjective].push(allPosts[i % allPosts.length]);
      }
    }
  });

  // Log distribution
  console.log(
    `[Convert] Distributed ${allPosts.length} posts across ${adjectives.length} adjectives`
  );
  const emptyAdjectives = Object.entries(adjectivePosts)
    .filter(([_, posts]) => posts.length === 0)
    .map(([adj, _]) => adj);
  if (emptyAdjectives.length > 0) {
    console.warn(
      `[Convert] Adjectives with no posts: ${emptyAdjectives.join(", ")}`
    );
  }

  return adjectivePosts;
}

export function convertAdjectiveToNatural(
  adjectivePosts: Record<string, string[]>
): Record<string, string[]> {
  // Group adjective posts into natural categories
  const naturalCategories = {
    lore: [] as string[],
    knowledge: [] as string[],
    topic: [] as string[],
    style: [] as string[],
    mixed: [] as string[],
  };

  // Map adjectives to likely categories based on common patterns
  const adjectiveMapping: Record<string, keyof typeof naturalCategories> = {
    // Personal/experiential adjectives -> lore
    authentic: "lore",
    passionate: "lore",
    driven: "lore",

    // Expertise adjectives -> knowledge
    analytical: "knowledge",
    innovative: "knowledge",
    pragmatic: "knowledge",

    // Opinion/perspective adjectives -> topic
    visionary: "topic",
    "forward-thinking": "topic",
    opinionated: "topic",

    // Communication adjectives -> style
    assertive: "style",
    collaborative: "style",
    charismatic: "style",

    // Mixed/general -> mixed
    confident: "mixed",
    influential: "mixed",
    transformative: "mixed",
  };

  Object.entries(adjectivePosts).forEach(([adjective, posts]) => {
    const category = adjectiveMapping[adjective] || "mixed";
    naturalCategories[category].push(...posts);
  });

  return naturalCategories;
}
