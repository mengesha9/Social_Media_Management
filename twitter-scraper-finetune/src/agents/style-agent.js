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
No spelling mistakes.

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
            },
            chat: {
              type: "array",
              items: { type: "string" },
              description: "Array of chat/response style guidelines",
            },
            post: {
              type: "array",
              items: { type: "string" },
              description: "Array of post/content style guidelines",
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

    // Normalize and validate the style object
    const normalizedStyle = this.normalizeStyleObject(result);

    // Return the result as-is since it's already in the correct format
    return normalizedStyle;
  }

  // Helper method to normalize and validate style object
  normalizeStyleObject(result) {
    // If the result isn't what we expected, return empty structure
    if (!result || !result.style || typeof result.style !== "object") {
      console.log(
        `\n[StyleAgent] Invalid result format. Returning empty style object.`
      );
      return {
        style: {
          all: [],
          chat: [],
          post: [],
        },
      };
    }

    // Create a new style object to ensure correct structure
    const normalizedStyle = {
      style: {
        all: [],
        chat: [],
        post: [],
      },
    };

    // Check if style is already an object with the correct properties
    if (result.style) {
      const style = result.style;

      // Handle the 'all' array
      if (Array.isArray(style.all)) {
        normalizedStyle.style.all = [...style.all];
      }

      // Handle the 'chat' array - also check for common typos like 'Bat' or 'Chat'
      if (Array.isArray(style.chat)) {
        normalizedStyle.style.chat = [...style.chat];
      } else if (Array.isArray(style.Chat)) {
        console.log(
          `\n[StyleAgent] Found 'Chat' property instead of 'chat'. Fixing...`
        );
        normalizedStyle.style.chat = [...style.Chat];
      } else if (Array.isArray(style.Bat)) {
        console.log(
          `\n[StyleAgent] Found 'Bat' property instead of 'chat'. Fixing...`
        );
        normalizedStyle.style.chat = [...style.Bat];
      } else if (Array.isArray(style.bat)) {
        console.log(
          `\n[StyleAgent] Found 'bat' property instead of 'chat'. Fixing...`
        );
        normalizedStyle.style.chat = [...style.bat];
      }

      // Handle the 'post' array
      if (Array.isArray(style.post)) {
        normalizedStyle.style.post = [...style.post];
      } else if (Array.isArray(style.Post)) {
        console.log(
          `\n[StyleAgent] Found 'Post' property instead of 'post'. Fixing...`
        );
        normalizedStyle.style.post = [...style.Post];
      }
    }

    return normalizedStyle;
  }
}
