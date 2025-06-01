export const createLorePrompt = (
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
You are an expert at analyzing social media content and extracting personal/professional lore. Your task is to analyze tweets and extract 15-20 distinct pieces of personal and professional lore about the user. Each lore item should be a single sentence describing something specific about them such as their experiences, accomplishments, beliefs, preferences, habits, memorable moments, etc.
Lore should be true facts about ${accountName}. They should be things that the user has stated about themselves or revealed in a confident tone indicating their veracity, and that are always true. If ${accountName} went skiing, for example, that isn't relevant. But if ${accountName} saved someone's life while skiing, that's great lore and should be recorded. Be very specific, and capture anything that is unique to this user and their life story.
Twitter Account Name: ${accountName}
Twitter Account Bio: ${accountBio}


Twitter Account Tweets: 
${contentStrings.join("\n")}

Your goal is to extract 15-20 pieces of personal and professional lore about this person based on their tweets. 
"Lore" means facts, stories, preferences, experiences, and notable moments that define who they are.

For each lore item:
1. Write only a single sentence
2. Write the sentence in the voice of ${accountName}
3. Focus on their real experiences, preferences, accomplishments, beliefs, and habits
4. Draw directly from what the person has shared in their tweets
5. Be specific and include contextual details where available

Do not begin statements with pronouns or the user's name.
Each statement should begin directly with a verb, verb phrase, or adjective that describes an action, fact, characteristic, belief, or interest.

Look for:
- Professional achievements and roles
- Personal stories and anecdotes
- Unique experiences they've shared
- Relationships and collaborations
- Preferences and opinions
- Interests and hobbies
- Memorable quotes or recurring themes
- Values and beliefs
- Fun facts about the user
- Random facts about the user
- Unusual facts about the user

No spelling mistakes.`
}
