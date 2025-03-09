import { BaseAgent } from "./base-agent.js";

export class StyleAgent extends BaseAgent {
  getSystemPrompt() {
    return 'You are a specialized agent focused on analyzing and documenting a person\'s communication style from their social media presence. Your task is to identify specific style guidelines that capture their unique voice, writing patterns, and communication preferences across general writing, chat responses, and posts. Each guideline should be specific, evidence-based, and actionable. You must respond with a JSON object containing a \'style\' field that contains three arrays: all (general writing style), chat (response style), and post (content style). The structure must be exactly: { "style": { "all": [...], "chat": [...], "post": [...] } }';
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

Here is the EXACT format of your response:

{
  "style": {
    "all": [
      "Guideline 1",
      "Guideline 2",
      "..."
    ],
    "chat": [
      "Guideline 1",
      "Guideline 2",
      "..."
    ],
    "post": [
      "Guideline 1",
      "Guideline 2",
      "..."
    ]
  }
}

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

IMPORTANT: Your response MUST be a JSON object with a 'style' field containing an object with three arrays named 'all', 'chat', and 'post'. You must respond in this EXACT JSON format - and nothing else.

The format you need to respond in is:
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
}

DO NOT return a flat array like this:
{
  "style": [
    "Guideline 1",
    "Guideline 2"
  ]
}

This is INCORRECT. The correct format has three separate arrays inside an object.`;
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
              minItems: 4,
              maxItems: 12,
            },
            chat: {
              type: "array",
              items: { type: "string" },
              description: "Array of chat/response style guidelines",
              minItems: 4,
              maxItems: 10,
            },
            post: {
              type: "array",
              items: { type: "string" },
              description: "Array of post/content style guidelines",
              minItems: 4,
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

    // Check if the result has the expected structure
    if (result.style && Array.isArray(result.style)) {
      console.log(
        `\n[StyleAgent] Detected flat array response instead of nested object. Restructuring...`
      );

      // The API returned a flat array instead of the expected nested structure
      // Let's restructure it to match our expected format
      const guidelines = result.style;
      const totalGuidelines = guidelines.length;

      // Calculate how many guidelines to allocate to each category
      // We'll aim for a 40/30/30 split for all/chat/post if possible
      const allCount = Math.min(Math.ceil(totalGuidelines * 0.4), 12);
      const remainingGuidelines = totalGuidelines - allCount;
      const chatCount = Math.min(Math.ceil(remainingGuidelines / 2), 10);
      const postCount = Math.min(remainingGuidelines - chatCount, 10);

      // Create the restructured object
      const restructuredStyle = {
        all: guidelines.slice(0, allCount),
        chat: guidelines.slice(allCount, allCount + chatCount),
        post: guidelines.slice(
          allCount + chatCount,
          allCount + chatCount + postCount
        ),
      };

      console.log(
        `\n[StyleAgent] Restructured Result:`,
        JSON.stringify(restructuredStyle, null, 2)
      );

      // Check if the restructured arrays meet the minimum requirements
      if (restructuredStyle.all.length < 4) {
        console.log(
          `\n[StyleAgent] Warning: Restructured 'all' array has fewer than 4 items (${restructuredStyle.all.length})`
        );
      }

      if (restructuredStyle.chat.length < 4) {
        console.log(
          `\n[StyleAgent] Warning: Restructured 'chat' array has fewer than 4 items (${restructuredStyle.chat.length})`
        );
      }

      if (restructuredStyle.post.length < 4) {
        console.log(
          `\n[StyleAgent] Warning: Restructured 'post' array has fewer than 4 items (${restructuredStyle.post.length})`
        );
      }

      return restructuredStyle;
    }

    // Validate the result against our expectations
    if (result.style) {
      const { all, chat, post } = result.style;

      // Check if arrays meet the minimum requirements
      if (all && all.length < 4) {
        console.log(
          `\n[StyleAgent] Warning: 'all' array has fewer than 4 items (${all.length})`
        );
      }

      if (chat && chat.length < 4) {
        console.log(
          `\n[StyleAgent] Warning: 'chat' array has fewer than 4 items (${chat.length})`
        );
      }

      if (post && post.length < 4) {
        console.log(
          `\n[StyleAgent] Warning: 'post' array has fewer than 4 items (${post.length})`
        );
      }
    }

    return result.style;
  }
}
