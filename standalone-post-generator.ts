import logger from "@squib/logger";

export type TargetCharacterAttributes = {
  system: string
  bio: string[]
  lore: string[]
  postExamples: string[] // this will be real tweets
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  messageExamples: {
    name: string
    content: {
      text: string
    }
  }[][]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
}

interface ElizaState {
  values: { [key: string]: any }
  data: { [key: string]: any }
  text: string
}

/**
 * Adds a header to a body of text, matching Eliza's addHeader function
 */
function addHeader(header: string, body: string): string {
  return body.length > 0 ? `${header ? `${header}\n` : header}${body}\n` : ""
}

/**
 * Simple template replacement function matching Eliza's behavior
 */
function composePromptFromState(options: {
  state: ElizaState
  template: string
}): string {
  const { state, template } = options

  let result = template

  // Replace {{variable}} patterns with values from state.values
  const templatePattern = /\{\{([^}]+)\}\}/g
  result = result.replace(templatePattern, (match, key) => {
    const trimmedKey = key.trim()
    return state.values[trimmedKey] || match
  })

  return result
}

/**
 * Creates CHARACTER provider data matching Eliza's characterProvider
 */
function createCharacterProvider(
  character: TargetCharacterAttributes,
  agentName: string
): {
  values: { [key: string]: any }
  data: { [key: string]: any }
  text: string
} {
  // Handle bio (random selection from array, matching Eliza's logic)
  const bioText = character.bio
    .sort(() => 0.5 - Math.random())
    .slice(0, 10)
    .join(" ")
  const bio = addHeader(`# About ${agentName}`, bioText)

  // System prompt
  const system = character.system ?? ""

  // Select random topic if available
  const topicString =
    character.topics && character.topics.length > 0
      ? character.topics[Math.floor(Math.random() * character.topics.length)]
      : null
  const topic = topicString || ""

  // Format topics list (excluding the selected topic)
  const topics =
    character.topics && character.topics.length > 0
      ? `${agentName} is also interested in ${character.topics
          .filter((topic) => topic !== topicString)
          .sort(() => 0.5 - Math.random())
          .slice(0, 5)
          .map((topic, index, array) => {
            if (index === array.length - 2) {
              return `${topic} and `
            }
            if (index === array.length - 1) {
              return topic
            }
            return `${topic}, `
          })
          .join("")}`
      : ""

  // Select random adjective if available
  const adjectiveString =
    character.adjectives && character.adjectives.length > 0
      ? character.adjectives[
          Math.floor(Math.random() * character.adjectives.length)
        ]
      : ""
  const adjective = adjectiveString || ""

  // Format post examples
  const formattedCharacterPostExamples = character.postExamples
    ? character.postExamples
        .sort(() => 0.5 - Math.random())
        .slice(0, 50)
        .join("\n")
    : ""

  const characterPostExamples =
    formattedCharacterPostExamples &&
    formattedCharacterPostExamples.replace(/\n/g, "").length > 0
      ? addHeader(
          `# Example Posts for ${agentName}`,
          formattedCharacterPostExamples
        )
      : ""

  // Post directions (combining all and post styles)
  const postDirections =
    character.style?.all?.length > 0 || character.style?.post?.length > 0
      ? addHeader(
          `# Post Directions for ${agentName}`,
          [
            ...(character.style?.all || []),
            ...(character.style?.post || []),
          ].join("\n")
        )
      : ""

  const values = {
    agentName,
    bio,
    system,
    topic,
    topics,
    adjective,
    postDirections,
    directions: postDirections,
    examples: characterPostExamples,
    characterPostExamples,
  }

  const data = {
    bio,
    adjective,
    topic,
    topics,
    character,
    directions: postDirections,
    examples: characterPostExamples,
    system,
  }

  const topicSentence = topicString
    ? `${agentName} is currently interested in ${topicString}`
    : ""
  const adjectiveSentence = adjectiveString
    ? `${agentName} is ${adjectiveString}`
    : ""

  // Combine all text sections
  const text = [
    bio,
    adjectiveSentence,
    topicSentence,
    topics,
    postDirections,
    characterPostExamples,
    system,
  ]
    .filter(Boolean)
    .join("\n\n")

  return { values, data, text }
}

/**
 * Creates a minimal RECENT_MESSAGES provider (empty for post generation)
 */
function createRecentMessagesProvider(): {
  values: { [key: string]: any }
  data: { [key: string]: any }
  text: string
} {
  return {
    values: {
      recentPosts: "",
      recentMessages: "",
      recentMessageInteractions: "",
      recentPostInteractions: "",
      recentInteractions: "",
    },
    data: {
      recentMessages: [],
      recentInteractions: [],
    },
    text: "No recent messages available",
  }
}

/**
 * The post creation template from Eliza core
 */
const postCreationTemplate = `# Task: Create a post in the voice and style and perspective of {{agentName}} @{{twitterUserName}}.

Example task outputs:
1. A post about the importance of AI in our lives
<response>
  <thought>I am thinking about writing a post about the importance of AI in our lives</thought>
  <post>AI is changing the world and it is important to understand how it works</post>
  <imagePrompt>A futuristic cityscape with flying cars and people using AI to do things</imagePrompt>
</response>

2. A post about dogs
<response>
  <thought>I am thinking about writing a post about dogs</thought>
  <post>Dogs are man's best friend and they are loyal and loving</post>
  <imagePrompt>A dog playing with a ball in a park</imagePrompt>
</response>

3. A post about finding a new job
<response>
  <thought>Getting a job is hard, I bet there's a good tweet in that</thought>
  <post>Just keep going!</post>
  <imagePrompt>A person looking at a computer screen with a job search website</imagePrompt>
</response>

{{providers}}

Write a post that is {{adjective}} about {{topic}} (without mentioning {{topic}} directly), from the perspective of {{agentName}}. Do not add commentary or acknowledge this request, just write the post.
Your response should be 1, 2, or 3 sentences (choose the length at random).
Your response should not contain any questions. Brief, concise statements only. The total character count MUST be less than 280. No emojis. Use \\n\\n (double spaces) between statements if there are multiple statements in your response.

Your output should be formatted in XML like this:
<response>
  <thought>Your thought here</thought>
  <post>Your post text here</post>
  <imagePrompt>Optional image prompt here</imagePrompt>
</response>

The "post" field should be the post you want to send. Do not including any thinking or internal reflection in the "post" field.
The "imagePrompt" field is optional and should be a prompt for an image that is relevant to the post. It should be a single sentence that captures the essence of the post. ONLY USE THIS FIELD if it makes sense that the post would benefit from an image.
The "thought" field should be a short description of what the agent is thinking about before responding, inlcuding a brief justification for the response. Includate an explanation how the post is relevant to the topic but unique and different than other posts.
Your reponse should ONLY contain the XML block.`

/**
 * Generates the exact prompt that Eliza would use for post generation
 *
 * @param character - The character attributes
 * @param agentName - The name of the agent (defaults to "Agent")
 * @param twitterUserName - The Twitter username (optional)
 * @returns The complete prompt ready to send to an LLM
 */
export function generateElizaPostPrompt(
  character: TargetCharacterAttributes,
  agentName: string = "Agent",
  twitterUserName?: string
): string {
  // Create provider data
  const characterProvider = createCharacterProvider(character, agentName)
  const recentMessagesProvider = createRecentMessagesProvider()

  // Combine provider texts
  const providersText = [characterProvider.text, recentMessagesProvider.text]
    .filter(Boolean)
    .join("\n\n")

  // Create state object matching Eliza's structure
  const state: ElizaState = {
    values: {
      ...characterProvider.values,
      ...recentMessagesProvider.values,
      providers: providersText,
      twitterUserName: twitterUserName || agentName,
    },
    data: {
      providers: {
        CHARACTER: characterProvider,
        RECENT_MESSAGES: recentMessagesProvider,
      },
    },
    text: providersText,
  }

  // Generate the final prompt using the template
  const prompt = composePromptFromState({
    state,
    template: postCreationTemplate,
  })

  return prompt
}

/**
 * Parses the XML response from the LLM to extract post content
 * Matches Eliza's parseKeyValueXml function
 */
export function parsePostResponse(xmlResponse: string): {
  thought?: string
  post?: string
  imagePrompt?: string
} | null {
  if (!xmlResponse) return null

  // Find the main XML block (e.g., <response>...</response>)
  const xmlBlockMatch = xmlResponse.match(/<(\w+)>([\s\S]*?)<\/\1>/)
  if (!xmlBlockMatch) {
    logger.warn("Could not find XML block in response")
    return null
  }

  const xmlContent = xmlBlockMatch[2]
  const result: { [key: string]: any } = {}

  // Regex to find <key>value</key> patterns
  const tagPattern = /<([\w-]+)>([\s\S]*?)<\/([\w-]+)>/g
  let match

  while ((match = tagPattern.exec(xmlContent)) !== null) {
    // Ensure opening and closing tags match
    if (match[1] === match[3]) {
      const key = match[1]
      const value = match[2]
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .trim()

      result[key] = value
    }
  }

  return Object.keys(result).length > 0 ? result : null
}

/**
 * Helper function to clean up the post text like Eliza does
 */
export function cleanupPostText(text: string): string {
  // Remove quotes
  let cleanedText = text.replace(/^['"](.*)['"]$/, "$1")
  // Fix newlines
  cleanedText = cleanedText.replace(/\\n/g, "\n\n")
  // Truncate to Twitter's character limit (280)
  if (cleanedText.length > 280) {
    cleanedText = truncateToCompleteSentence(cleanedText, 280)
  }
  return cleanedText
}

/**
 * Truncates text to complete sentence, matching Eliza's logic
 */
function truncateToCompleteSentence(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text
  }

  // Attempt to truncate at the last period within the limit
  const lastPeriodIndex = text.lastIndexOf(".", maxLength - 1)
  if (lastPeriodIndex !== -1) {
    const truncatedAtPeriod = text.slice(0, lastPeriodIndex + 1).trim()
    if (truncatedAtPeriod.length > 0) {
      return truncatedAtPeriod
    }
  }

  // If no period, truncate to the nearest whitespace within the limit
  const lastSpaceIndex = text.lastIndexOf(" ", maxLength - 1)
  if (lastSpaceIndex !== -1) {
    const truncatedAtSpace = text.slice(0, lastSpaceIndex).trim()
    if (truncatedAtSpace.length > 0) {
      return `${truncatedAtSpace}...`
    }
  }

  // Fallback: Hard truncate and add ellipsis
  const hardTruncated = text.slice(0, maxLength - 3).trim()
  return `${hardTruncated}...`
}

// Example usage:
/*
const character: TargetCharacterAttributes = {
  system: "You are a helpful AI assistant.",
  bio: ["An AI that loves to help people", "Passionate about technology"],
  lore: ["Created in 2024", "Trained on vast datasets"],
  postExamples: ["Just helped someone code today! #AI", "Technology is amazing"],
  adjectives: ["helpful", "knowledgeable", "friendly"],
  knowledge: ["AI", "Programming", "Technology"],
  topics: ["artificial intelligence", "coding", "future tech"],
  messageExamples: [[
    { name: "User", content: { text: "Hello!" } },
    { name: "AI", content: { text: "Hi there! How can I help you today?" } }
  ]],
  style: {
    all: ["Be concise and helpful"],
    chat: ["Use friendly tone"],
    post: ["Keep it under 280 characters", "No hashtags"]
  }
};

const prompt = generateElizaPostPrompt(character, "MyAI", "myai_bot");
// Send prompt to your LLM, then parse the response:
// const response = await callYourLLM(prompt);
// const parsed = parsePostResponse(response);
// const cleanPost = cleanupPostText(parsed.post);
*/
