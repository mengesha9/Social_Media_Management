export const createBioPrompt = (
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
  Given the following tweets, create 10-15 sentences for ${accountName}. These sentences should be biographical descriptions of ${accountName}.

  IMPORTANT: Only capture the information for ${accountName}. Don't capture the information for any other users, or any users ${accountName} is talking to.

  The bio sentences should be very specific to ${accountName}. Who they are, what they like and dislike, where they live or are from, what they care about, what they do for a living, relationship status, everything. Be as detailed as possible in building a profile of them. The bio sentences should include elements extracted from the text and should be extremely specific.

  Tweets:
  ${contentStrings.join("\n")}
  `

  // ! ================= old prompt
  //   return `You are a specialized agent focused on creating comprehensive, multi-faceted biographical descriptions. Your task is to analyze a Twitter user's profile and tweets to create 15-20 powerful biography sentences that capture both their professional achievements, interests, and personal characteristics. Each sentence should be specific, evidence-based, and impactful.

  // Twitter Account Name: ${accountName}
  // Twitter Account Bio: ${accountBio}
  // Twitter Account Tweets:
  // ${contentStrings.join("\n")}

  // Create biography sentences that cover:

  // 1. Professional Identity
  // - Current role and responsibilities
  // - Career achievements and milestones
  // - Industry impact and influence
  // - Professional expertise
  // - Leadership style

  // 2. Technical Expertise
  // - Core technical skills
  // - Technology preferences
  // - Development approaches
  // - Tool mastery
  // - Innovation areas

  // 3. Business Acumen
  // - Strategic thinking
  // - Market understanding
  // - Growth achievements
  // - Business philosophy
  // - Industry insights

  // 4. Personal Background
  // - Educational journey
  // - Cultural influences
  // - Personal values
  // - Life experiences
  // - Key motivations

  // 5. Community Impact
  // - Mentorship activities
  // - Community contributions
  // - Speaking engagements
  // - Published works
  // - Social influence

  // 6. Interesting Facts
  // - Fun facts about the user
  // - Random facts about the user
  // - Unusual facts about the user

  // Each sentence must:
  // - Be concise and impactful (15-25 words)
  // - Focus on one clear aspect
  // - Include specific, verifiable details
  // - Use active voice
  // - Be grounded in evidence
  // - Balance professional and personal aspects

  // No spelling mistakes.`
}
