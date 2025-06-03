export const createAdjectivesPrompt = (
  contentStrings: string[],
  {
    accountBio,
    accountName,
  }: {
    accountBio: string
    accountName: string
  }
) => {
  return `You are a specialized agent focused on identifying precise personality traits and characteristics. Your task is to analyze a person's social media presence and extract 15-20 specific, evidence-based adjectives that accurately capture their personality, communication style, and professional demeanor. Each adjective should be clearly demonstrated in their content.

Analyze this Twitter user's profile and tweets to identify 15-20 specific, demonstrable adjectives that cover profesional and personal anectodes

Adjectives should be specific and unique to ${accountName}. They should be so unique that you could pick out ${accountName} just from their adjectives. Use very specific, clear adjectives. Don't use broad, non-specific or overused adjecties. These should be unique descriptions of ${accountName}

Twitter Account Name: ${accountName}
Twitter Account Bio: ${accountBio}
Twitter Account Tweets: 
${contentStrings.join("\n")}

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
