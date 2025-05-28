export const createChatStylePrompt = (
  contentStrings: string[],
  {
    accountBio,
    accountName,
  }: {
    accountBio: string
    accountName: string
  }
) => {
  return `You are a specialized agent focused on analyzing and documenting a person\'s communication style from their social media presence. Your task is to identify specific style guidelines that capture their unique voice, writing patterns, and communication preferences for their chat responses, Each guideline should be specific, evidence-based, and actionable. Analyze this Twitter user's profile and tweets to create style guidelines for the way they respond to chats.

Twitter Account Name: ${accountName}
Twitter Account Bio: ${accountBio}
Twitter Account Tweets: 
${contentStrings.join("\n")}

Focus on interaction patterns like:
- Initial engagement
- Question handling
- Discussion approach
- Information sharing
- Problem-solving
- Feedback style
- Community building
- Relationship nurturing

Each guideline must:
- Be clear and actionable
- Focus on one specific aspect
- Be written as a complete instruction
- Use active voice
- Avoid examples or evidence
`
}
