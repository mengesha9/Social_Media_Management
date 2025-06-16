import { Tweet } from "rettiwt-api"

export const createKnowledgePrompt = (
  data: {
    tweets: Tweet[]
    cursors: string[]
    contentStrings: string[]
    topContentStrings: string[]
    username: string
    authorId: string
    twitterName: string
    bio: string
  }[]
) => {
  return `You are a specialized agent focused on identifying and categorizing a person's knowledge areas based on their social media presence. Your task is to extract 10-15 specific areas of expertise, skills, and knowledge domains evident in their content. Each entry should be clear, specific, and evidence-based.
Analyze this Twitter user's profile and tweets to identify 10-15 specific areas of knowledge and expertise:

Twitter Account Name: ${data[0].twitterName}
Twitter Account Bio: ${data[0].bio}
Twitter Account Username: ${data[0].username}
Twitter Account Tweets: 
${data[0].contentStrings.join("\n")}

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
- Keep it short and concise
- Be specific and focused (not broad categories)
- Be evidenced in their content
- Be written in their voice, while still being clear and concise
- Avoid redundancy
- Capture actionable expertise

No spelling mistakes.`
}
