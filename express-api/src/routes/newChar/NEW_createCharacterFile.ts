type CharacterFileData = {
  filteredTweets: {
    username: string
    authorId: string
    twitterName: string
    bio: string
    selectedTweets: string[]
  }[]
  linkedinData?: any
  model: "together" | "anthropic" | "openai"
}

export type CharacterFile = {
  bio: string[]
  lore: string[]
  knowledge: string[]
  messageExamples: Array<
    Array<{
      user: string
      content: { text: string }
    }>
  >
  postExamples: string[]
  topics: string[]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
  adjectives: string[]
}

type GenerationResult = {
  data: CharacterFile | null
  error: string | null
}

async function callLLM(
  prompt: string,
  model: CharacterFileData["model"]
): Promise<string | null> {
  try {
    let client: any
    let apiKey: string | undefined
    let response: any

    switch (model) {
      case "together":
        const Together = (await import("together-ai")).default
        apiKey = process.env.TOGETHER_API_KEY
        if (!apiKey) throw new Error("TOGETHER_API_KEY not set")
        client = new Together({ apiKey })

        response = await client.chat.completions.create({
          model: "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 2000,
          temperature: 0.7,
        })
        return response.choices[0]?.message?.content?.trim()

      case "anthropic":
        const Anthropic = (await import("@anthropic-ai/sdk")).default
        apiKey = process.env.ANTHROPIC_API_KEY
        if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set")
        client = new Anthropic({ apiKey })

        response = await client.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: 2000,
          temperature: 0.7,
          messages: [{ role: "user", content: prompt }],
        })
        return response.content[0]?.text?.trim()

      case "openai":
        const OpenAI = (await import("openai")).default
        apiKey = process.env.OPENAI_API_KEY
        if (!apiKey) throw new Error("OPENAI_API_KEY not set")
        client = new OpenAI({ apiKey })

        response = await client.chat.completions.create({
          model: "gpt-4o",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 2000,
          temperature: 0.7,
        })
        return response.choices[0]?.message?.content?.trim()
    }
  } catch (error) {
    console.error(`Error calling ${model}:`, error)
    return null
  }
}

function safeJSONParse<T>(
  jsonString: string | null,
  fallback: T,
  propertyName: string
): T {
  if (!jsonString) {
    console.warn(`No response for ${propertyName}, using fallback`)
    return fallback
  }

  try {
    const parsed = JSON.parse(jsonString)
    console.log(`Successfully parsed ${propertyName}`)
    return parsed
  } catch (error) {
    console.error(`Failed to parse JSON for ${propertyName}:`, error)
    console.error(`Raw response was:`, jsonString)

    // Try to extract JSON from response if it's wrapped in text
    const jsonMatch = jsonString.match(/\[.*\]|\{.*\}/s)
    if (jsonMatch) {
      try {
        const extracted = JSON.parse(jsonMatch[0])
        console.log(`Successfully extracted JSON for ${propertyName}`)
        return extracted
      } catch (extractError) {
        console.error(
          `Failed to extract JSON for ${propertyName}:`,
          extractError
        )
      }
    }

    return fallback
  }
}

async function generateTopics(data: CharacterFileData): Promise<string[]> {
  const mainUser = data.filteredTweets[0]
  const allTweets = data.filteredTweets.flatMap((user) => user.selectedTweets)

  const prompt = `Analyze these tweets from ${mainUser.twitterName} (@${mainUser.username}) and other influencing accounts to identify the main topics they discuss.

Bio: ${mainUser.bio}

Selected Tweets:
${allTweets
  .slice(0, 100)
  .map((tweet, i) => `${i + 1}. ${tweet}`)
  .join("\n")}

Generate 15-25 topics that this person frequently discusses. These should be specific enough to be useful for content generation but broad enough to cover their range of interests.

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["topic1", "topic2", "topic3"]`

  const response = await callLLM(prompt, data.model)
  return safeJSONParse(response, [], "topics")
}

async function generateBio(
  data: CharacterFileData,
  topics: string[]
): Promise<string[]> {
  const mainUser = data.filteredTweets[0]
  const mainUserTweets = mainUser.selectedTweets.slice(0, 50)

  const prompt = `Create a bio for ${mainUser.twitterName} (@${mainUser.username}) based on their tweets and profile.

Twitter Bio: ${mainUser.bio}
Main Topics: ${topics.join(", ")}

Sample Tweets:
${mainUserTweets.map((tweet, i) => `${i + 1}. ${tweet}`).join("\n")}

Create 5-7 bio statements that capture who this person is, what they're known for, and their key characteristics. Each statement should be complete and standalone.

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["bio statement 1", "bio statement 2"]`

  const response = await callLLM(prompt, data.model)
  return safeJSONParse(response, [], "bio")
}

async function generateLore(
  data: CharacterFileData,
  topics: string[]
): Promise<string[]> {
  const mainUser = data.filteredTweets[0]
  const mainUserTweets = mainUser.selectedTweets.slice(0, 50)

  const prompt = `Create lore/background stories for ${mainUser.twitterName} (@${mainUser.username}) based on their tweets.

Main Topics: ${topics.join(", ")}
Twitter Bio: ${mainUser.bio}

Sample Tweets:
${mainUserTweets.map((tweet, i) => `${i + 1}. ${tweet}`).join("\n")}

Generate 10-15 lore statements that capture their experiences, memories, and background knowledge. These should feel like insider knowledge about their journey and expertise.

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["lore statement 1", "lore statement 2"]`

  const response = await callLLM(prompt, data.model)
  return safeJSONParse(response, [], "lore")
}

async function generateKnowledge(
  data: CharacterFileData,
  topics: string[]
): Promise<string[]> {
  const mainUser = data.filteredTweets[0]
  const mainUserTweets = mainUser.selectedTweets.slice(0, 50)

  const prompt = `Identify the specific knowledge areas for ${mainUser.twitterName} (@${mainUser.username}) based on their tweets.

Main Topics: ${topics.join(", ")}
Twitter Bio: ${mainUser.bio}

Sample Tweets:
${mainUserTweets.map((tweet, i) => `${i + 1}. ${tweet}`).join("\n")}

Generate 15-20 specific knowledge areas they demonstrate expertise in. These should be concrete skills, facts, or areas of understanding.

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["knowledge area 1", "knowledge area 2"]`

  const response = await callLLM(prompt, data.model)
  return safeJSONParse(response, [], "knowledge")
}

async function generatePostExamples(
  data: CharacterFileData
): Promise<string[]> {
  const mainUser = data.filteredTweets[0]
  const bestTweets = mainUser.selectedTweets.slice(0, 30)

  const prompt = `Generate post examples that sound EXACTLY like ${mainUser.twitterName} (@${mainUser.username}) based on their actual tweets.

Twitter Bio: ${mainUser.bio}

Their Best Tweets:
${bestTweets.map((tweet, i) => `${i + 1}. ${tweet}`).join("\n")}

Create 10-15 new post examples that capture their exact voice, style, and topics. These should feel like tweets they would actually write.

Requirements:
- Match their exact tone and style
- Use similar vocabulary and phrases
- Cover their typical topics
- Maintain their personality traits
- Feel authentic to their voice

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["post example 1", "post example 2"]`

  const response = await callLLM(prompt, data.model)
  return safeJSONParse(response, [], "postExamples")
}

async function generateStyle(
  data: CharacterFileData,
  postExamples: string[]
): Promise<{ all: string[]; chat: string[]; post: string[] }> {
  const mainUser = data.filteredTweets[0]
  const sampleTweets = mainUser.selectedTweets.slice(0, 20)

  const prompt = `Analyze the writing style of ${mainUser.twitterName} (@${mainUser.username}) and categorize it for different contexts.

Twitter Bio: ${mainUser.bio}

Sample Tweets:
${sampleTweets.map((tweet, i) => `${i + 1}. ${tweet}`).join("\n")}

Post Examples:
${postExamples
  .slice(0, 10)
  .map((post, i) => `${i + 1}. ${post}`)
  .join("\n")}

Create style descriptors for three contexts:
- "all": Overall personality traits and communication style (8-15 traits)
- "chat": How they communicate in conversations/replies (8-15 traits)
- "post": How they write standalone posts/tweets (8-15 traits)

IMPORTANT: Return ONLY a valid JSON object with this exact structure. No other text or explanation:
{
  "all": ["trait1", "trait2", "trait3"],
  "chat": ["trait1", "trait2", "trait3"],
  "post": ["trait1", "trait2", "trait3"]
}`

  const response = await callLLM(prompt, data.model)
  return safeJSONParse(response, { all: [], chat: [], post: [] }, "style")
}

async function generateAdjectives(data: CharacterFileData): Promise<string[]> {
  const mainUser = data.filteredTweets[0]
  const sampleTweets = mainUser.selectedTweets.slice(0, 30)

  const prompt = `Generate adjectives that describe ${mainUser.twitterName} (@${mainUser.username}) based on their tweets.

Twitter Bio: ${mainUser.bio}

Sample Tweets:
${sampleTweets.map((tweet, i) => `${i + 1}. ${tweet}`).join("\n")}

Generate 20-30 adjectives that capture their personality, expertise, and communication style. Include both personality traits and descriptive words about their work/interests.

Examples: "innovative", "passionate", "analytical", "creative", "strategic", "authentic"

IMPORTANT: Return ONLY a valid JSON array of adjective strings. No other text or explanation. Format: ["adjective1", "adjective2", "adjective3"]`

  const response = await callLLM(prompt, data.model)
  return safeJSONParse(response, [], "adjectives")
}

async function generateMessageExamples(
  data: CharacterFileData,
  style: { all: string[]; chat: string[]; post: string[] }
): Promise<Array<Array<{ user: string; content: { text: string } }>>> {
  const mainUser = data.filteredTweets[0]
  const sampleTweets = mainUser.selectedTweets.slice(0, 20)

  const prompt = `Create conversation examples for ${mainUser.twitterName} (@${mainUser.username}) based on their communication style.

Twitter Bio: ${mainUser.bio}
Chat Style: ${style.chat.join(", ")}

Sample Tweets:
${sampleTweets.map((tweet, i) => `${i + 1}. ${tweet}`).join("\n")}

Create 3-4 conversation examples showing how they interact with others. Each conversation should have 4-6 exchanges.

IMPORTANT: Return ONLY a valid JSON array with this exact structure. No other text or explanation:
[
  [
    {"user": "{{user1}}", "content": {"text": "question or comment"}},
    {"user": "${mainUser.username}", "content": {"text": "their authentic response"}},
    {"user": "{{user1}}", "content": {"text": "follow-up question"}},
    {"user": "${mainUser.username}", "content": {"text": "another authentic response"}}
  ]
]`

  const response = await callLLM(prompt, data.model)
  return safeJSONParse(response, [], "messageExamples")
}

export default async function createCharacterFile(
  data: CharacterFileData
): Promise<GenerationResult> {
  try {
    if (!data.filteredTweets || data.filteredTweets.length === 0) {
      return { data: null, error: "No filtered tweets provided" }
    }

    console.log(
      `Starting character file generation for ${data.filteredTweets[0].twitterName} using ${data.model}`
    )

    // Generate each property separately in logical order with detailed logging
    console.log(
      "Starting parallel generation of all character file components..."
    )

    const [
      topics,
      bio,
      lore,
      knowledge,
      postExamples,
      style,
      adjectives,
      messageExamples,
    ] = await Promise.all([
      generateTopics(data).then((result) => {
        console.log(`Generated ${result.length} topics`)
        return result
      }),
      generateTopics(data).then(async (result) => {
        const bioResult = await generateBio(data, result)
        console.log(`Generated ${bioResult.length} bio statements`)
        return bioResult
      }),
      generateTopics(data).then(async (result) => {
        const loreResult = await generateLore(data, result)
        console.log(`Generated ${loreResult.length} lore statements`)
        return loreResult
      }),
      generateTopics(data).then(async (result) => {
        const knowledgeResult = await generateKnowledge(data, result)
        console.log(`Generated ${knowledgeResult.length} knowledge areas`)
        return knowledgeResult
      }),
      generatePostExamples(data).then((result) => {
        console.log(`Generated ${result.length} post examples`)
        return result
      }),
      generatePostExamples(data).then(async (result) => {
        const styleResult = await generateStyle(data, result)
        console.log(
          `Generated style - all: ${styleResult.all.length}, chat: ${styleResult.chat.length}, post: ${styleResult.post.length}`
        )
        return styleResult
      }),
      generateAdjectives(data).then((result) => {
        console.log(`Generated ${result.length} adjectives`)
        return result
      }),
      generatePostExamples(data).then(async (result) => {
        const styleResult = await generateStyle(data, result)
        const messageExamplesResult = await generateMessageExamples(
          data,
          styleResult
        )
        console.log(
          `Generated ${messageExamplesResult.length} message examples`
        )
        return messageExamplesResult
      }),
    ])

    const characterFile: CharacterFile = {
      bio,
      lore,
      knowledge,
      messageExamples,
      postExamples,
      topics,
      style,
      adjectives,
    }

    console.log(
      `Character file generation completed for ${data.filteredTweets[0].twitterName}`
    )
    console.log("Final counts:", {
      bio: bio.length,
      lore: lore.length,
      knowledge: knowledge.length,
      messageExamples: messageExamples.length,
      postExamples: postExamples.length,
      topics: topics.length,
      styleAll: style.all.length,
      styleChat: style.chat.length,
      stylePost: style.post.length,
      adjectives: adjectives.length,
    })

    return { data: characterFile, error: null }
  } catch (error) {
    console.error("Error in createCharacterFile:", error)
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
