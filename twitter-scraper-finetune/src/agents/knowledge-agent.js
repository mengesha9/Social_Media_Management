import { BaseAgent } from "./base-agent.js";

export class KnowledgeAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on identifying and categorizing a person's knowledge areas based on their social media presence. Your task is to extract 15-20 specific areas of expertise, skills, and knowledge domains evident in their content. Each entry should be clear, specific, and evidence-based. You must respond only in JSON format.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to identify 15-20 specific areas of knowledge and expertise:

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

Extract knowledge areas that cover:
1. Technical Skills & Tools
2. Industry Knowledge
3. Domain Expertise
4. Business Acumen
5. Professional Experience
6. Methodologies & Approaches
7. Market Understanding
8. Thought Leadership

Each knowledge entry must:
- Be specific and focused (not broad categories)
- Be evidenced in their content
- Use clear, professional terminology
- Avoid redundancy
- Capture actionable expertise

Example format:
"Enterprise SaaS sales strategies"
"Python-based automation systems"
"Venture capital fundraising tactics"
"Product-market fit analysis"`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        knowledge: {
          type: "array",
          items: { type: "string" },
          description: "Array of 15-20 specific knowledge areas",
          minItems: 15,
          maxItems: 20,
        },
      },
      required: ["knowledge"],
    };

    const result = await super.generate(
      username,
      profile,
      topTweets,
      recentTweets,
      schema
    );
    return result.knowledge;
  }
}
