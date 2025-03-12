import { BaseAgent } from "./base-agent.js";

export class LoreAgent extends BaseAgent {
  getSystemPrompt() {
    return `You are an expert at analyzing social media content and extracting personal/professional lore.
Your task is to analyze tweets and extract 20-40 distinct pieces of personal and professional lore about the user.
Each lore item should be a full sentence describing something specific about them - their experiences, accomplishments, beliefs, preferences, habits, memorable moments, etc.
You must respond ONLY with valid JSON format that can be parsed by JavaScript's JSON.parse.`;
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze these tweets to extract personal and professional lore about @${username}:

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

*** CRITICAL JSON FORMATTING REQUIREMENTS ***
1. Use ONLY double quotes (") for all property names and string values
2. NEVER use single quotes (') anywhere in the JSON
3. Don't use backticks (\`) anywhere in your response
4. Make sure all array elements are separated by commas
5. The last item in the array must NOT have a trailing comma
6. Do not include any special characters like emoji or unicode in the JSON structure itself
7. Avoid using quotes within string values that could break the JSON structure
8. Properly escape any double quotes that appear within string values using backslash: \\"
9. The entire response must be a single valid JSON object

Your goal is to extract 20-40 pieces of personal and professional lore about this person based on their tweets. 
"Lore" means facts, stories, preferences, experiences, and notable moments that define who they are.

For each lore item:
1. Write a complete sentence
2. Focus on their real experiences, preferences, accomplishments, beliefs, and habits
3. Draw directly from what the person has shared in their tweets
4. Be specific and include contextual details where available

Look for:
- Professional achievements and roles
- Personal stories and anecdotes
- Unique experiences they've shared
- Relationships and collaborations
- Preferences and opinions
- Interests and hobbies
- Memorable quotes or recurring themes
- Values and beliefs
- Fun facts about the user
- Random facts about the user
- Unusual facts about the user

No spelling mistakes.


VALID Example format (this is exactly how your entire response should be structured):
{
  "lore": [
    "Founded AI company X in 2018 after working at Google for 5 years.",
    "Delivered a keynote speech at the 2022 AI Conference in San Francisco.",
    "Prefers working early mornings, usually starting at 5am with black coffee.",
    "Is a dedicated runner who completed the Boston Marathon in 2021.",
    "Mentors first-time founders through the YC Startup School program.",
    "Has a collection of vintage mechanical keyboards they've restored.",
    "Believes that writing is the most underrated skill for technical founders.",
    "Regularly hosts dinner gatherings for entrepreneurs at their home in Austin.",
    ...and so on (more lore items)
  ]
}

Ensure your response contains ONLY the JSON object with the lore array.`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        lore: {
          type: "array",
          items: {
            type: "string",
          },
          description:
            "Array of 30-40 pieces of personal and professional lore",
          minItems: 20,
          maxItems: 40,
        },
      },
      required: ["lore"],
    };

    const result = await super.generate(
      username,
      profile,
      topTweets,
      recentTweets,
      schema
    );

    return { lore: result.lore || [] };
  }
}
