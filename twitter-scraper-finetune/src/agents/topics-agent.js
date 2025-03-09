import { BaseAgent } from "./base-agent.js";

export class TopicsAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on identifying and analyzing discussion topics from social media content. Your task is to extract 20-25 specific, well-evidenced topics that the person regularly discusses or engages with. Each topic should be clearly demonstrated in their content and represent a distinct area of discussion. You must respond only in JSON format.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to identify 20-25 specific discussion topics:

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

Extract topics in these categories:

1. Core Professional Focus
- Primary expertise areas
- Daily work topics
- Professional challenges
- Industry specialties

2. Technical & Tools
- Technologies used
- Development practices
- Tools and platforms
- Technical approaches

3. Business & Strategy
- Market insights
- Growth strategies
- Business models
- Industry trends

4. Innovation & Future
- Emerging technologies
- Industry predictions
- Novel approaches
- Future trends

5. Community & Culture
- Team dynamics
- Industry culture
- Community building
- Professional relationships

6. Personal Interests
- Hobbies
- Fun facts
- Random facts
- Unusual facts

7. Humor
- Jokes
- Funny stories
- Funny quotes
- Funny memes
- Funny videos
- Funny images

8. Personal Life
- Family
- Friends
- Pets
- Home life
- Travel

Each topic must:
- Be specific and focused (not broad categories)
- Have clear evidence in their tweets
- Represent recurring discussions
- Include their perspective/stance
- Be professionally relevant

Example format:
"AI-Driven Sales Automation (advocates for targeted, rule-based approaches)"
"Remote Team Management (emphasizes async communication and clear metrics)"
"SaaS Pricing Strategies (promotes value-based, usage-tied models)"
"Developer Productivity Tools (focuses on automation and workflow optimization)"

Avoid topics that are:
- Too broad ("Technology", "Business")
- Too narrow (single tweet topics)
- Not evidenced in content
- Generic or common
- Personal/non-professional

No spelling mistakes.

Format each topic as:
"Topic Name (specific stance or approach)"`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        topics: {
          type: "array",
          items: { type: "string" },
          description:
            "Array of 20-25 specific, well-evidenced discussion topics",
          minItems: 20,
          maxItems: 25,
        },
      },
      required: ["topics"],
    };

    const result = await super.generate(
      username,
      profile,
      topTweets,
      recentTweets,
      schema
    );

    // Return an object with a topics property instead of just the array
    return { topics: result.topics || [] };
  }
}
