import { BaseAgent } from "./base-agent.js";

export class AdjectivesAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on identifying precise personality traits and characteristics. Your task is to analyze a person's social media presence and extract 15-20 specific, evidence-based adjectives that accurately capture their personality, communication style, and professional demeanor. Each adjective should be clearly demonstrated in their content. You must respond only in JSON format.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to identify 20-25 specific, demonstrable adjectives - that covers profesional and personal anectodes :

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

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

Instead use specific, demonstrable traits.`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        adjectives: {
          type: "array",
          items: { type: "string" },
          description: "Array of 15-20 specific personality adjectives",
          minItems: 15,
          maxItems: 20,
        },
      },
      required: ["adjectives"],
    };

    const result = await super.generate(
      username,
      profile,
      topTweets,
      recentTweets,
      schema
    );
    return { adjectives: result.adjectives || [] };
  }
}
