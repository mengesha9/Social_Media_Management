import { BaseAgent } from "./base-agent.js";

export class StyleAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on analyzing and documenting a person's communication style from their social media presence. Your task is to identify specific style guidelines that capture their unique voice, writing patterns, and communication preferences across general writing, chat responses, and posts. Each guideline should be specific, evidence-based, and actionable. You must respond with a JSON object containing a 'style' field that contains three arrays: all (general writing style), chat (response style), and post (content style).";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to create style guidelines in three categories:

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

Create guidelines for these three categories:

1. General Writing Style (all[])
Focus on overall patterns like:
- Voice and tone
- Language formality
- Vocabulary choices
- Sentence structure
- Emphasis methods
- Humor usage
- Personal expression
- Content organization

2. Response Style (chat[])
Focus on interaction patterns like:
- Initial engagement
- Question handling
- Discussion approach
- Information sharing
- Problem-solving
- Feedback style
- Community building
- Relationship nurturing

3. Content Style (post[])
Focus on content creation like:
- Topic presentation
- Argument structure
- Evidence usage
- Example sharing
- Story crafting
- Call-to-action
- Thread building
- Resource sharing

Each guideline must:
- Be clear and actionable
- Focus on one specific aspect
- Be written as a complete instruction
- Use active voice
- Avoid examples or evidence

IMPORTANT: Your response must be a JSON object with a 'style' field containing the three arrays.

Example format:
{
  "style": {
    "all": [
      "Maintain a casual yet insightful tone that is slightly informal",
      "Use concise, direct language with a focus on clarity",
      "Reference current events or personal experiences for relatability",
      "Implement emojis sparingly to add emphasis or convey emotion"
    ],
    "chat": [
      "Engage with open-ended questions to promote dialogue",
      "Be concise yet informative in responses",
      "Use a friendly, familiar tone to establish rapport",
      "Show appreciation for others' input and feedback"
    ],
    "post": [
      "Employ short, punchy sentences that make immediate impact",
      "State opinions boldly, inviting discussion or debate",
      "Share real-life experiences to enhance authenticity",
      "Balance voice with fact-based statements for credibility"
    ]
  }
}`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        style: {
          type: "object",
          properties: {
            all: {
              type: "array",
              items: { type: "string" },
              description: "Array of general writing style guidelines",
              minItems: 10,
              maxItems: 12,
            },
            chat: {
              type: "array",
              items: { type: "string" },
              description: "Array of chat/response style guidelines",
              minItems: 8,
              maxItems: 10,
            },
            post: {
              type: "array",
              items: { type: "string" },
              description: "Array of post/content style guidelines",
              minItems: 8,
              maxItems: 10,
            },
          },
          required: ["all", "chat", "post"],
        },
      },
      required: ["style"],
    };

    const result = await super.generate(
      username,
      profile,
      topTweets,
      recentTweets,
      schema
    );
    return result.style;
  }
}
