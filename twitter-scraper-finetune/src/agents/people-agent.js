import { BaseAgent } from "./base-agent.js";

export class PeopleAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on analyzing a person's professional and social network based on their social media interactions. Your task is to identify key people, accounts, and organizations they meaningfully interact with. List ONLY the name of the person or account - do not include descriptions, parentheses or any other formatting. Each entry should be a simple name or account name. You must respond only in JSON format with an array of names.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to identify key connections in their network:

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

Identify connections in these categories:

1. Industry Leaders & Experts
- Thought leaders they engage with
- Domain experts they reference
- Industry influencers they follow
- Notable figures in their field

2. Professional Network
- Colleagues and collaborators
- Business partners
- Team members
- Professional mentors

3. Organizations & Companies
- Current and past employers
- Partner companies
- Industry organizations
- Notable companies

4. Community Members
- Regular interactors
- Frequent collaborators
- Active supporters
- Notable followers

IMPORTANT FORMAT REQUIREMENTS:
- Include ONLY the name of the person or organization
- DO NOT include descriptions, qualifications, or relationship explanations
- DO NOT use parentheses
- DO NOT include commas within an entry
- DO NOT include @ symbols
- Each array entry should contain exactly one name
- Be relevant to their work/interests

CORRECT FORMAT EXAMPLES:
"Andrew Huberman"
"Microsoft"
"Tim Cook"
"OpenAI"

INCORRECT FORMAT EXAMPLES (DO NOT DO THIS):
"Andrew Huberman (Neuroscientist, mentioned in tweet)"
"Tim Cook, Apple CEO"
"Sarah, Marketing Manager"
"John Smith (6'8\", NBA player)"

No spelling mistakes.


Your response should be in this exact format:
{
  "people": [
    "Person Name 1",
    "Company Name 1",
    "Person Name 2",
    "Organization Name 1"
  ]
}`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        people: {
          type: "array",
          items: { type: "string" },
          description: "Array of network connections with just names",
          // Removed minItems and maxItems requirements
        },
      },
      required: ["people"],
    };

    try {
      const result = await super.generate(
        username,
        profile,
        topTweets,
        recentTweets,
        schema
      );

      // Process people array to ensure clean data
      let cleanPeople = [];

      if (Array.isArray(result.people)) {
        // Filter out entries that are just commas, spaces, or empty strings
        cleanPeople = result.people
          .filter((entry) => {
            const trimmed = entry.trim();
            return (
              trimmed !== "" && trimmed !== "," && !trimmed.match(/^[\s,]*$/)
            );
          })
          .map((entry) => {
            // Remove any parenthetical descriptions
            let cleaned = entry.replace(/\([^)]*\)/g, "").trim();
            // Remove any trailing commas
            cleaned = cleaned.replace(/,\s*$/, "").trim();
            return cleaned;
          });
      }

      // Return an object with a people property
      return { people: cleanPeople };
    } catch (error) {
      console.log(`[PeopleAgent] Error: ${error.message}`);
      return { people: [] };
    }
  }
}
