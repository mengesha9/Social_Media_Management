import { charactersTable } from "@squib/db"

type Character = typeof charactersTable.$inferSelect

export function generateExamplePosts(character: Character | null) {
  // If no character or no postExamples, return placeholder posts
  if (
    !character ||
    !character.postExamples ||
    character.postExamples.length === 0
  ) {
    return [
      {
        id: 1,
        content: "Waiting for character creation to complete...",
        isPlaceholder: true,
      },
      {
        id: 2,
        content: "Your agent is being created. This may take a few minutes.",
        isPlaceholder: true,
      },
      {
        id: 3,
        content:
          "Once complete, you'll see example posts here based on your agent's personality.",
        isPlaceholder: true,
      },
    ]
  }

  // Generate posts from the character's postExamples
  // Limit to 6 posts for the curation view
  const posts = character.postExamples.slice(0, 6).map((content, index) => ({
    id: index + 1,
    content,
    isPlaceholder: false,
  }))

  // If we have fewer than 6 posts, pad with some generated ones based on topics
  if (posts.length < 6 && character.topics && character.topics.length > 0) {
    const remainingSlots = 6 - posts.length
    const topicPosts = character.topics
      .slice(0, remainingSlots)
      .map((topic, index) => ({
        id: posts.length + index + 1,
        content: `I've been thinking about ${topic} lately. What are your thoughts on this?`,
        isPlaceholder: false,
      }))
    posts.push(...topicPosts)
  }

  return posts
}
