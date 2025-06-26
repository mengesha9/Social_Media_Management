import { CharacterFile } from "../character-file/initial/createInitialCharacterFile"
import { LLMProvider } from "../character-gen-config"
import callLLMWithRetry from "../utils/callLLMWithRetry"

type GeneratedReply = {
  reply: string
  thought: string
  originalTweet: string
  context: {
    selectedAdjective: string
    selectedTopic: string
  }
}

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)]
}

// Generate random tweet scenarios for the character to reply to
function generateRandomTweetScenarios(characterFile: CharacterFile): string[] {
  const scenarios = [
    `What's the best advice you've ever received about ${getRandomElement(characterFile.topics)}?`,
    `I'm struggling with ${getRandomElement(characterFile.topics)}. Any tips?`,
    `Hot take: ${getRandomElement(characterFile.topics)} is overrated. Thoughts?`,
    `Just started learning about ${getRandomElement(characterFile.topics)}. Where should I begin?`,
    `Anyone else think ${getRandomElement(characterFile.topics)} is getting too complicated?`,
    `What's one thing you wish people knew about ${getRandomElement(characterFile.topics)}?`,
    `Can someone explain ${getRandomElement(characterFile.topics)} in simple terms?`,
    `Unpopular opinion: ${getRandomElement(characterFile.topics)} isn't as important as people think`,
    `What are your thoughts on the future of ${getRandomElement(characterFile.topics)}?`,
    `I just had a breakthrough with ${getRandomElement(characterFile.topics)}! Anyone else experienced this?`,
    `Why is ${getRandomElement(characterFile.topics)} so difficult to understand?`,
    `Share your best ${getRandomElement(characterFile.topics)} resource`,
    `What's the biggest misconception about ${getRandomElement(characterFile.topics)}?`,
    `How has ${getRandomElement(characterFile.topics)} changed your life?`,
    `Is ${getRandomElement(characterFile.topics)} worth the hype?`,
  ]

  return scenarios
}

function buildReplyPrompt(
  characterFile: CharacterFile,
  originalTweet: string,
  selectedAdjective: string,
  selectedTopic: string,
  twitterName: string,
  username: string,
  minLength: number,
  maxLength: number
): string {
  return `# Task: Create a reply in the voice and style of ${twitterName} @${username} to the following tweet.

Original Tweet: "${originalTweet}"

Example reply outputs:
1. Replying to a tweet about career advice
<response>
  <thought>This person is asking for career advice, I should share something helpful based on my experience</thought>
  <reply>Focus on building real skills, not just collecting certifications. The market rewards problem-solvers.</reply>
</response>

2. Replying to a tweet about technology
<response>
  <thought>They seem frustrated with technology complexity, I can relate and offer perspective</thought>
  <reply>I felt the same way when I started. Break it down into smaller pieces - it gets easier.</reply>
</response>

# About ${twitterName}
## ${twitterName}'s bio: ${characterFile.bio.join(", ")}
## ${twitterName}'s backstory: ${characterFile.lore.join(", ")}
## ${twitterName} could be described as: ${characterFile.adjectives.join(", ")}
## ${twitterName} knows about: ${characterFile.knowledge.join(", ")}

# Reply style for ${twitterName}:
${characterFile.style.chat.join(", ")}, ${characterFile.style.all.join(", ")}

# Example conversations ${twitterName} has had:
${characterFile.messageExamples
  .map((conversation) =>
    conversation.map((msg) => `${msg.user}: ${msg.content.text}`).join("\n")
  )
  .slice(0, 3)
  .join("\n\n")}

Write a reply from ${twitterName} that:
- Naturally embodies their ${selectedAdjective} personality 
- Shows knowledge about ${selectedTopic} if relevant
- Feels authentic to their voice and communication style
- Is between ${minLength} and ${maxLength} characters
- Responds helpfully and genuinely to the original tweet

Do not:
- Force topics that don't fit naturally
- Be overly promotional or sales-focused
- Include hashtags unless they naturally fit
- Exceed the character limit

Your output should be formatted in XML like this:
<response>
  <thought>Your thought process here</thought>
  <reply>Your reply text here (${minLength}-${maxLength} characters)</reply>
</response>

The "reply" field should be the actual reply you want to send. 
The "thought" field should explain your thinking and how you're embodying the ${selectedAdjective} trait.
Your response should ONLY contain the XML block.`
}

function parseXMLReplyResponse(
  xmlString: string
): { reply: string; thought: string } | null {
  try {
    // Extract thought
    const thoughtMatch = xmlString.match(/<thought>(.*?)<\/thought>/s)
    const thought = thoughtMatch ? thoughtMatch[1].trim() : ""

    // Extract reply
    const replyMatch = xmlString.match(/<reply>(.*?)<\/reply>/s)
    const reply = replyMatch ? replyMatch[1].trim() : ""

    if (!reply || !thought) {
      console.error("Failed to extract reply or thought from XML response")
      return null
    }

    return { reply, thought }
  } catch (error) {
    console.error("Error parsing XML reply response:", error)
    return null
  }
}

export default async function generateReplies(
  characterFile: CharacterFile,
  n: number,
  model: LLMProvider = "together",
  twitterName?: string,
  username?: string,
  typicalReplyLength?: [number, number]
) {
  try {
    if (!characterFile) {
      return { data: null, error: "No character file provided" }
    }

    if (n <= 0) {
      return { data: null, error: "Number of replies must be greater than 0" }
    }

    // Use provided names or fallback to placeholder
    const name = twitterName || "User"
    const handle = username || "user"

    // Calculate character limits
    const minLength = typicalReplyLength ? typicalReplyLength[0] * 4 : 60
    const maxLength = typicalReplyLength ? typicalReplyLength[1] * 4 : 200

    console.log(
      `Generating ${n} replies for ${name} using ${model} (${minLength}-${maxLength} chars)`
    )

    const generatedReplies: GeneratedReply[] = []
    const errors: string[] = []

    // Generate random tweet scenarios to reply to
    const tweetScenarios = generateRandomTweetScenarios(characterFile)

    for (let i = 0; i < n; i++) {
      let success = false
      let lastError = ""

      // Retry up to 3 times for each reply
      for (let attempt = 1; attempt <= 3 && !success; attempt++) {
        try {
          // Randomly select elements for each reply
          const selectedAdjective = getRandomElement(characterFile.adjectives)
          const selectedTopic = getRandomElement(characterFile.topics)
          const originalTweet = getRandomElement(tweetScenarios)

          console.log(
            `Reply ${i + 1} (attempt ${attempt}): Using adjective "${selectedAdjective}" responding to "${originalTweet.substring(0, 50)}..."`
          )

          // Build prompt
          const prompt = buildReplyPrompt(
            characterFile,
            originalTweet,
            selectedAdjective,
            selectedTopic,
            name,
            handle,
            minLength,
            maxLength
          )

          // Call LLM
          const response = await callLLMWithRetry<string>(prompt, {
            maxTokens: 2000,
          })

          if (!response) {
            lastError = `No response from LLM on attempt ${attempt}`
            console.warn(`Reply ${i + 1} attempt ${attempt}: ${lastError}`)
            continue
          }

          // Parse XML response
          const parsed = parseXMLReplyResponse(response)

          if (!parsed) {
            lastError = `Failed to parse XML response on attempt ${attempt}`
            console.warn(`Reply ${i + 1} attempt ${attempt}: ${lastError}`)
            console.error(`Raw response was:`, response)
            continue
          }

          // Check character limits
          if (
            parsed.reply.length < minLength ||
            parsed.reply.length > maxLength
          ) {
            lastError = `Reply length ${parsed.reply.length} outside bounds (${minLength}-${maxLength})`
            console.warn(`Reply ${i + 1} attempt ${attempt}: ${lastError}`)
            continue
          }

          generatedReplies.push({
            reply: parsed.reply,
            thought: parsed.thought,
            originalTweet,
            context: {
              selectedAdjective,
              selectedTopic,
            },
          })

          console.log(
            `Successfully generated reply ${i + 1} on attempt ${attempt}`
          )
          success = true

          // Small delay to avoid rate limiting
          if (i < n - 1) {
            await new Promise((resolve) => setTimeout(resolve, 500))
          }
        } catch (error) {
          lastError = `Error on attempt ${attempt}: ${error instanceof Error ? error.message : "Unknown error"}`
          console.error(`Reply ${i + 1} attempt ${attempt}: ${lastError}`)

          // Small delay before retry
          if (attempt < 3) {
            await new Promise((resolve) => setTimeout(resolve, 1000))
          }
        }
      }

      // If all attempts failed, log the error
      if (!success) {
        const errorMsg = `Failed to generate reply ${i + 1} after 3 attempts. Last error: ${lastError}`
        console.error(errorMsg)
        errors.push(errorMsg)
      }
    }

    console.log(
      `Reply generation completed: ${generatedReplies.length}/${n} successful`
    )

    if (generatedReplies.length === 0) {
      return {
        data: null,
        error: `Failed to generate any replies. Errors: ${errors.join("; ")}`,
      }
    }

    return {
      data: generatedReplies as GeneratedReply[],
      error:
        errors.length > 0 ? `Some replies failed: ${errors.join("; ")}` : null,
    }
  } catch (error) {
    console.error("Error in generateReplies:", error)
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
