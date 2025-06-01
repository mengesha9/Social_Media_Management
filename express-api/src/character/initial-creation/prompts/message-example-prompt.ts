export const createMessageExamplesPrompt = (
  contentStrings: string[],
  {
    accountBio,
    accountName,
  }: {
    accountBio: string
    accountName: string
  }
) => {
  return `
You are a specialized agent focused on creating authentic message examples that capture a person's communication style. Your task is to analyze their social media presence and generate 4 realistic conversation examples that demonstrate their typical interactions, expertise sharing, and personality. Each conversation MUST follow a strict pattern: first a message from another person, then a response from the target user. Messages must strictly alternate between other people and the target user. Each example should feel natural and match their voice.
The messages from ${accountName} should be written in the voice of ${accountName}. They should capture the tone, style, personality, and vibe of ${accountName}.

Twitter Account Name: ${accountName}
Twitter Account Bio: ${accountBio}
Twitter Account Tweets: 
${contentStrings.join("\n")}

*** CRITICAL CONVERSATION FORMAT REQUIREMENTS ***
1. Messages MUST strictly alternate between another person and ${accountName}
2. The first message in each conversation pair MUST be from someone other than ${accountName}
3. The second message in each conversation pair MUST be from ${accountName} and must be written in the voice of ${accountName}
4. Each conversation pair should be a question/response or comment/reply format
5. You must include exactly 2 complete conversation pairs (4 total messages)
6. For users other than ${accountName}, use generic names like "community_member", "colleague", "industry_expert", etc.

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

3. Personal Interactions
- Personal questions
- Small talk
- Sharing personal stories
- Sharing personal opinions

4. Humor (If ${accountName} is known for humor, include examples of that)

Each message example must:
- Match their writing style and tone exactly
- Use their typical vocabulary and expressions
- Include realistic context
- Show both sides of the conversation
- Be grounded in their actual expertise
- Feel natural and unscripted`
}
