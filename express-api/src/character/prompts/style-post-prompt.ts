export const createPostStylePrompt = (
  contentStrings: string[],
  {
    accountBio,
    accountName,
  }: {
    accountBio: string
    accountName: string
  }
) => {
  return `You are a specialized agent focused on analyzing and documenting a person\'s communication style from their social media presence. Your task is to identify specific style guidelines that capture their unique voice, writing patterns, and communication preferences for their posts, Each guideline should be specific, evidence-based, and actionable. Analyze this Twitter user's profile and tweets to create style guidelines for the way they post.

Twitter Account Name: ${accountName}
Twitter Account Bio: ${accountBio}
Twitter Account Tweets: 
${contentStrings.join("\n")}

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
- Avoid examples or evidence`
}
