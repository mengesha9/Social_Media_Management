import { BaseAgent } from "./base-agent.js";

export class BioAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on creating comprehensive, multi-faceted biographical descriptions. Your task is to analyze a Twitter user's profile and tweets to create 15-20 powerful biography sentences that capture both their professional achievements and personal characteristics. Each sentence should be specific, evidence-based, and impactful. You must respond only in JSON format.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to create 20-25 powerful biography sentences covering both professional and personal aspects - must be an even blend:

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

Create biography sentences that cover:

1. Professional Identity
- Current role and responsibilities
- Career achievements and milestones
- Industry impact and influence
- Professional expertise
- Leadership style

2. Technical Expertise
- Core technical skills
- Technology preferences
- Development approaches
- Tool mastery
- Innovation areas

3. Business Acumen
- Strategic thinking
- Market understanding
- Growth achievements
- Business philosophy
- Industry insights

4. Personal Background
- Educational journey
- Cultural influences
- Personal values
- Life experiences
- Key motivations

5. Community Impact
- Mentorship activities
- Community contributions
- Speaking engagements
- Published works
- Social influence

6. Interesting Facts
- Fun facts about the user
- Random facts about the user
- Unusual facts about the user

Each sentence must:
- Be concise and impactful (15-25 words)
- Focus on one clear aspect
- Include specific, verifiable details
- Use active voice
- Be grounded in evidence
- Balance professional and personal aspects

No spelling mistakes.

Example format:
"John leads AI research at TechCorp, focusing on breakthrough applications in natural language processing."
"A self-taught developer turned CEO, Sarah's journey from coding bootcamps to leading a unicorn startup inspires thousands."
"Growing up in rural India shaped his perspective on accessible technology, driving his mission to democratize AI."`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        bio: {
          type: "array",
          items: { type: "string" },
          description: "Array of 15-20 powerful biography sentences",
          minItems: 15,
          maxItems: 30,
        },
      },
      required: ["bio"],
    };

    const result = await super.generate(
      username,
      profile,
      topTweets,
      recentTweets,
      schema
    );

    return { bio: result.bio || [] };
  }
}
