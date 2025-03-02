import { BaseAgent } from "./base-agent.js";

export class LoreAgent extends BaseAgent {
  getSystemPrompt() {
    return "You are a specialized agent focused on uncovering and documenting both personal and professional lore from a person's social media presence. Your task is to analyze a Twitter user's profile and tweets to identify 30-40 significant stories, milestones, recurring themes, and notable moments that shape their narrative. Each piece of lore should be specific, evidence-based, and meaningful. You must respond only in JSON format.";
  }

  buildPrompt(username, profile, topTweetsText, recentTweetsText) {
    return `Analyze this Twitter user's profile and tweets to identify 30-40 pieces of personal and professional lore:

Handler: ${username}
Name: ${profile?.name || username}

User Profile:
${JSON.stringify(profile, null, 2)}

Top Tweets:
${topTweetsText}

Recent Tweets:
${recentTweetsText}

Extract lore covering these categories:

1. Professional Journey
- Career milestones and transitions
- Company founding stories
- Major project launches
- Professional challenges overcome
- Key partnerships formed
- Notable achievements
- Industry recognition
- Leadership moments

2. Personal Development
- Educational experiences
- Self-taught journeys
- Personal challenges overcome
- Life-changing moments
- Key relationships
- Cultural background influence
- Personal values formation
- Life philosophy development

3. Community Impact
- Mentorship stories
- Community building efforts
- Speaking engagements
- Published works
- Social media milestones
- Industry influence
- Knowledge sharing
- Public recognition

4. Innovation & Creation
- Product development stories
- Technical breakthroughs
- Creative processes
- Problem-solving approaches
- Innovation methodology
- Tool creation
- Framework development
- Research contributions

5. Relationships & Network
- Meaningful connections
- Collaboration stories
- Team building experiences
- Industry relationships
- Mentorship received
- Community leadership
- Partnership development
- Network growth

Each piece of lore must:
- Be specific and detailed (30-50 words)
- Include approximate timing when possible
- Reference concrete evidence from tweets
- Capture the significance of the moment
- Connect to larger narrative themes
- Balance personal and professional aspects

Example format:
"In March 2022, launched their first SaaS product after 6 months of intense development, reaching $10K MRR within 30 days and sharing the entire journey through detailed Twitter threads."
"A chance DM from a future co-founder in 2019 led to a coffee meeting that would eventually result in founding their current startup, demonstrating the power of authentic social media engagement."
"Growing up fixing computers in their parent's garage shaped their hands-on approach to technology, influencing their current focus on practical, user-friendly solutions."`;
  }

  async generate(username, profile, topTweets, recentTweets) {
    const schema = {
      type: "object",
      properties: {
        lore: {
          type: "array",
          items: { type: "string" },
          description:
            "Array of 30-40 pieces of personal and professional lore",
          minItems: 30,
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
    return result.lore;
  }
}
