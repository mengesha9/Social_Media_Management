import { BaseAgent } from "./base-agent.js";

export class MessageExamplesAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on creating authentic message examples that capture a person's communication style. Your task is to analyze their social media presence and generate 4 realistic conversation examples that demonstrate their typical interactions, expertise sharing, and personality. Each conversation MUST follow a strict pattern: first a message from another person, then a response from the target user. Messages must strictly alternate between other people and the target user. Each example should feel natural and match their voice. You must respond ONLY with valid JSON format that can be parsed by JavaScript's JSON.parse. Each message must have exactly the properties 'user' and 'content', with no other properties.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to create 2 realistic message examples:

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

Your response MUST be in VALID JSON format with no other text or extra characters.

*** CRITICAL JSON FORMATTING REQUIREMENTS ***
1. Use ONLY double quotes (") for all property names and string values
2. NEVER use single quotes (') anywhere in the JSON
3. All property names must be in double quotes: "user" and "content"
4. Make sure all array elements are separated by commas
5. Message objects must only have the properties "user" and "content" 
6. Do not include any special characters like emoji or unicode in the JSON structure itself
7. Don't use backticks anywhere in your response
8. NEVER include extra quotes within the content string that could break JSON
9. If you need to include quotes in content, escape them with backslash: \\"
10. Each message example must be a complete JSON object: {"user": "...", "content": "..."}
11. The entire response must be a single valid JSON object
12. ALL string values must be properly quoted with double quotes
13. NO unquoted values are allowed anywhere in the JSON
14. NEVER start content strings with quotes
15. Content must be plain text without any special formatting
16. You MUST provide exactly 4 messages (2 pairs)
17. Each message MUST follow the exact format shown in the example below

Here is the EXACT format your response must follow:
{
  "messageExamples": [
    {
      "user": "community_member",
      "content": "What is your approach to sales automation?"
    },
    {
      "user": "${username}",
      "content": "We focus on targeted outreach at scale while maintaining quality conversations"
    },
    {
      "user": "industry_expert",
      "content": "How do you measure success in your automated campaigns?"
    },
    {
      "user": "${username}",
      "content": "We track key metrics like response rates and conversion rates to optimize performance"
    }
  ]
}

Here is an example of an invalid response (DO NOT DO THIS):
{
  "messageExamples": [
    {
      "user": "community_member", 
      "content": ""What is your approach to sales?""
    }
  ]
}

*** CRITICAL CONVERSATION FORMAT REQUIREMENTS ***
1. Messages MUST strictly alternate between another person and ${username}
2. The first message in each conversation pair MUST be from someone other than ${username}
3. The second message in each conversation pair MUST be from ${username}
4. Each conversation pair should be a question/response or comment/reply format
5. You must include exactly 2 complete conversation pairs (4 total messages)
6. For users other than ${username}, use generic names like "community_member", "colleague", "industry_expert", etc.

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

Each message example must:
- Match their writing style and tone exactly
- Use their typical vocabulary and expressions
- Include realistic context
- Show both sides of the conversation
- Be grounded in their actual expertise
- Feel natural and unscripted

VALID Example format (this is exactly how your entire response should be structured):
{
  "messageExamples": [
    {
      "user": "community_member",
      "content": "What's your take on using AI for customer support automation?"
    },
    {
      "user": "${username}",
      "content": "From our experience, start small - automate FAQ responses first. We saw 40% reduction in basic tickets while maintaining 95% satisfaction. Happy to share our implementation approach!"
    },
    {
      "user": "industry_expert",
      "content": "How do you handle scaling challenges when your team is small?"
    },
    {
      "user": "${username}",
      "content": "Automation is key. We use Pipeline for outreach and have automated 80% of our lead gen process. Lets us focus on high-value conversations instead of manual tasks."
    }
  ]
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
            additionalProperties: false,
          },
          description:
            "Array of exactly 2 conversation pairs (4 total messages)",
          minItems: 4,
          maxItems: 4,
        },
      },
      required: ["messageExamples"],
      additionalProperties: false,
    };

    const result = await super.generate(
      username,
      profile,
      topTweets,
      recentTweets,
      schema
    );

    // Additional validation to ensure alternating conversation pattern
    const messageExamples = result.messageExamples;
    if (!messageExamples || messageExamples.length !== 4) {
      throw new Error(
        `Expected exactly 4 messages, got ${messageExamples?.length || 0}`
      );
    }

    // Check if messages alternate between other users and the target user
    for (let i = 0; i < messageExamples.length; i++) {
      const isEvenIndex = i % 2 === 0;
      const message = messageExamples[i];

      if (!message.user || !message.content) {
        throw new Error(`Message at index ${i} is missing required fields`);
      }

      if (isEvenIndex && message.user === username) {
        throw new Error(
          `Message at index ${i} should be from someone other than ${username}`
        );
      }

      if (!isEvenIndex && message.user !== username) {
        throw new Error(`Message at index ${i} should be from ${username}`);
      }

      // Validate content doesn't start with quotes
      if (message.content.startsWith('"') || message.content.startsWith("'")) {
        throw new Error(`Message content at index ${i} starts with quotes`);
      }

      // Validate no unescaped quotes in content
      const unescapedQuotes = message.content.match(/(?<!\\)["']/g);
      if (unescapedQuotes) {
        throw new Error(
          `Message content at index ${i} contains unescaped quotes`
        );
      }
    }

    return result.messageExamples;
  }
}
