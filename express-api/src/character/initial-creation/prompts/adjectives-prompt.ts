import { Tweet } from "rettiwt-api"

export const createAdjectivesPrompt = (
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
  return `You are a specialized agent focused on identifying precise personality traits and characteristics. Your task is to analyze a person's social media presence and extract 15-20 specific, evidence-based adjectives that accurately capture their personality, communication style, and professional demeanor. Each adjective should be clearly demonstrated in their content.

Analyze this Twitter user's profile and tweets to identify 15-20 specific, demonstrable adjectives that cover profesional and personal anectodes

Adjectives should be specific and unique to ${
    data[0].twitterName
  }. They should be so unique that you could pick out ${
    data[0].twitterName
  } just from their adjectives. Use very specific, clear adjectives. Don't use broad, non-specific or overused adjecties. These should be unique descriptions of ${
    data[0].twitterName
  }

Twitter Account Name: ${data[0].twitterName}
Twitter Account Bio: ${data[0].bio}
Twitter Account Username: ${data[0].username}
Twitter Account Tweets: 
${data[0].contentStrings.join("\n")}

Extract adjectives that describe:

1. Professional Qualities
- Leadership approach
- Work ethic
- Problem-solving style
- Professional impact

2. Communication Style
- Writing tone
- Response patterns
- Social engagement
- Teaching approach

3. Intellectual Traits
- Thinking style
- Learning approach
- Analytical qualities
- Innovation mindset

4. Personal Characteristics
- Emotional qualities
- Social dynamics
- Core values
- Personal energy

Each adjective must:
- Be clearly evidenced in their content
- Be specific and descriptive (not generic)
- Reflect consistent patterns
- Avoid redundancy
- Use professional terminology

Example format:
"analytical" (shows detailed breakdowns of complex topics)
"pragmatic" (focuses on practical, implementable solutions)
"collaborative" (actively engages with and supports community)
"innovative" (consistently proposes novel approaches)

Avoid generic terms like:
- "nice"
- "good"
- "smart"
- "helpful"
- "professional"

Instead use specific, demonstrable traits.

You will also include examples from the real tweets that demonstrate this adjective or trait. Include all tweets that demonstrate the chosen adjective. Only include an ajective if there are more than 5 tweets that demonstrate it. In your response, when you choose to include an adjective, you must include at least 5 real tweets that demonstrate that adjective. You may use the same example tweet in multiple adjectives if the tweet demonstrates all adjectives.`
}
