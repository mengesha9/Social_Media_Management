import { BaseAgent } from "./base-agent.js";

export class KnowledgeAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on identifying and categorizing a person's knowledge areas based on their social media presence. Your task is to extract 15-20 specific areas of expertise, skills, and knowledge domains evident in their content. Each entry should be clear, specific, and evidence-based. You must respond only in JSON format with a 'knowledge' array containing string items.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to identify 20-25 specific areas of knowledge and expertise:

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
9. Personal Interests
10. Hobbies
11. Fun Facts
12. Random Facts
13. Unusual Facts

Each knowledge entry must:
- Be specific and focused (not broad categories)
- Be evidenced in their content
- Use clear, professional terminology
- Avoid redundancy
- Capture actionable expertise

IMPORTANT: Your response MUST be a valid JSON object with a 'knowledge' array containing string items. Do not include any special characters or formatting that might break the JSON structure.
No spelling mistakes.

Example format:
{
  "knowledge": [
    "Enterprise SaaS sales strategies",
    "Python-based automation systems",
    "Venture capital fundraising tactics",
    "Product-market fit analysis",
    "LinkedIn outreach optimization",
    "B2B lead generation techniques",
    "Sales automation tools",
    "CRM integration best practices",
    "Revenue operations management",
    "Growth hacking methodologies",
    "Customer acquisition strategies",
    "Sales team leadership",
    "Marketing funnel optimization",
    "Data-driven decision making",
    "AI applications in sales"
  ]
}`;
  }

  cleanResponse(content) {
    // First use the base class's cleaning method
    try {
      content = super.cleanResponse(content);
    } catch (error) {
      // If the base cleaning fails, try to extract just the JSON part
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        content = jsonMatch[0];
      } else {
        throw error;
      }
    }

    return content;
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

    try {
      const result = await super.generate(
        username,
        profile,
        topTweets,
        recentTweets,
        schema
      );

      // Return an object with a knowledge property
      return { knowledge: result.knowledge || [] };
    } catch (error) {
      console.log(`\n[KnowledgeAgent] Error in generate:`, error.message);

      // Try to parse the raw response if it failed
      if (error.message.includes("JSON")) {
        try {
          // Create a fallback with a more lenient approach
          console.log(
            `\n[KnowledgeAgent] Attempting to fix malformed JSON response`
          );

          // Extract the knowledge items from the error message if possible
          const errorMessage = error.message;
          const responseMatch = errorMessage.match(/Response: (.*)/s);

          if (responseMatch && responseMatch[1]) {
            const rawResponse = responseMatch[1];

            // Try to extract an array of strings
            const itemsMatch = rawResponse.match(
              /"knowledge":\s*\[([\s\S]*?)\]/
            );

            if (itemsMatch && itemsMatch[1]) {
              // Split by commas and clean up each item
              const items = itemsMatch[1]
                .split(",")
                .map((item) => item.trim().replace(/^"|"$/g, "").trim())
                .filter((item) => item && item.length > 0);

              if (items.length >= 10) {
                console.log(
                  `\n[KnowledgeAgent] Successfully extracted ${items.length} knowledge items`
                );
                // Return properly structured object
                return { knowledge: items };
              }
            }
          }
        } catch (parseError) {
          console.log(
            `\n[KnowledgeAgent] Failed to fix malformed JSON:`,
            parseError.message
          );
        }
      }

      // Return a minimal set of knowledge areas as a fallback
      console.log(`\n[KnowledgeAgent] Returning fallback knowledge areas`);
      return {
        knowledge: [
          "Sales automation",
          "LinkedIn outreach",
          "B2B marketing",
          "Customer acquisition",
          "Revenue operations",
          "Growth strategies",
          "Sales productivity",
          "Lead generation",
          "Business development",
          "Marketing automation",
          "CRM management",
          "Sales analytics",
          "Customer relationship management",
          "Sales team leadership",
          "Business strategy",
        ],
      };
    }
  }
}
