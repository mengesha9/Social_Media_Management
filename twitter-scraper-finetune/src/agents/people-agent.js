import { BaseAgent } from "./base-agent.js";

export class PeopleAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on analyzing a person's professional and social network based on their social media interactions. Your task is to identify 20-25 key people, accounts, and organizations they meaningfully interact with, capturing the nature and context of these relationships. Each entry should be specific and based on clear evidence. You must respond only in JSON format.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to identify 20-25 key connections in their network:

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
- Notable startups/tech companies

4. Community Members
- Regular interactors
- Frequent collaborators
- Active supporters
- Notable followers

Each connection entry must:
- Include the person/organization name
- Note the nature of the relationship
- Be based on actual interactions
- Provide context of connection
- Exclude @ symbols
- Be relevant to their work/interests

Example format:
"Sarah Chen (AI Ethics researcher, frequent collaborator on ML projects)"
"TechCorp (Current employer, leading AI initiatives)"
"John Smith (Industry mentor, provides strategic guidance)"
"AI Ethics Board (Professional organization, active member)"`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        people: {
          type: "array",
          items: { type: "string" },
          description: "Array of 20-25 key network connections with context",
          minItems: 20,
          maxItems: 25,
        },
      },
      required: ["people"],
    };

    const result = await super.generate(
      username,
      profile,
      topTweets,
      recentTweets,
      schema
    );
    return result.people;
  }
}
