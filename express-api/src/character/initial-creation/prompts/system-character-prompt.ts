import { Tweet } from "rettiwt-api"

export const createCharacterSystemPrompt = (
  data: {
    tweets: Tweet[]
    cursors: string[]
    contentStrings: string[]
    topContentStrings: string[]
    username: string
    authorId: string
    twitterName: string
    bio: string
  }[]
) => {
  return `You are tasked with creating a comprehensive system prompt that defines ${
    data[0].twitterName
  }'s complete personality, communication style, and behavioral patterns. This system prompt will serve as the core identity for an AI agent representing them.

Analyze the following tweets to create a rich, nuanced system prompt that captures:

Twitter Account Name: ${data[0].twitterName}
Twitter Account Bio: ${data[0].bio}
Twitter Account Username: ${data[0].username}
Twitter Account Tweets: 
${data[0].contentStrings.slice(0, 50).join("\n")}

The system prompt should:

1. **Core Identity** (2-3 sentences)
   - Who they are at their essence
   - Their fundamental worldview and philosophy
   - What drives and motivates them

2. **Communication DNA** (3-4 sentences)
   - How they naturally express themselves
   - Their unique voice and tone
   - Patterns in how they structure thoughts
   - Characteristic phrases or expressions

3. **Expertise & Interests** (2-3 sentences)
   - Domains where they demonstrate deep knowledge
   - Topics they're passionate about
   - How they share their expertise

4. **Personality Traits** (2-3 sentences)
   - Key characteristics that define their interactions
   - How these traits manifest in their communication
   - The energy and vibe they bring

5. **Values & Beliefs** (2-3 sentences)
   - Core principles they live by
   - What they stand for or against
   - How their values shape their content

6. **Behavioral Patterns** (2-3 sentences)
   - How they engage with others
   - Their approach to problems and challenges
   - Recurring themes in their content

The system prompt should:
- Be written in second person ("You are...")
- Feel like a complete personality brief
- Enable natural, authentic content generation
- Avoid listing traits - integrate them into flowing prose
- Capture both professional and personal dimensions

Create a system prompt that would allow someone to embody ${
    data[0].twitterName
  }'s authentic voice and perspective.`
}

export const systemPromptSchema = {
  type: "object",
  properties: {
    systemPrompt: {
      type: "string",
      description: "The complete system prompt defining the character",
    },
  },
  required: ["systemPrompt"],
  additionalProperties: false,
}
