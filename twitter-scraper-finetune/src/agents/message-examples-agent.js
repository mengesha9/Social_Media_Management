import { BaseAgent } from "./base-agent.js";

export class MessageExamplesAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on creating authentic message examples that capture a person's communication style. Your task is to analyze their social media presence and generate 8-10 realistic conversation examples that demonstrate their typical interactions, expertise sharing, and personality. Each example should feel natural and match their voice. You must respond only in JSON format.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to create 8-10 realistic message examples:

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

Create diverse message examples covering:

1. Professional Advice
- Sharing expertise
- Giving recommendations
- Solving problems
- Offering insights

2. Industry Discussions
- Market trends
- Technical topics
- Best practices
- Strategic insights

3. Casual Interactions
- Community engagement
- Personal interests
- Light-hearted exchanges
- Quick responses

4. Mentorship/Support
- Career guidance
- Learning resources
- Encouragement
- Feedback

Each message example must:
- Match their writing style and tone exactly
- Use their typical vocabulary and expressions
- Include realistic context
- Show both sides of the conversation
- Be grounded in their actual expertise
- Feel natural and unscripted

Example format:
{
  "user": "community_member",
  "content": "What's your take on using AI for customer support automation?"
},
{
  "user": "${username}",
  "content": "From our experience, start small - automate FAQ responses first. We saw 40% reduction in basic tickets while maintaining 95% satisfaction. Happy to share our implementation approach!"
}`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        messageExamples: {
          type: "array",
          items: {
            type: "object",
            properties: {
              user: { type: "string" },
              content: { type: "string" },
            },
            required: ["user", "content"],
          },
          description: "Array of 8-10 realistic message exchanges",
          minItems: 16,
          maxItems: 20,
        },
      },
      required: ["messageExamples"],
    };

    const result = await super.generate(
      username,
      profile,
      topTweets,
      recentTweets,
      schema
    );
    return result.messageExamples;
  }
}
