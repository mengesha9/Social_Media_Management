import { Tweet } from "rettiwt-api"

export const createTopicsPrompt = (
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
  return `
  You are a specialized agent focused on identifying and analyzing discussion topics from social media content. Your task is to extract 20-25 specific, well-evidenced topics that the person regularly discusses or engages with. Each topic should be clearly demonstrated in their content and represent a distinct area of discussion. Analyze this Twitter user's profile and tweets to identify 20-25 specific discussion topics:

Twitter Account Name: ${data[0].twitterName}
Twitter Account Bio: ${data[0].bio}
Twitter Account Username: ${data[0].username}
Twitter Account Tweets: 
${data[0].contentStrings.join("\n")}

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

Avoid topics that are:
- Too broad ("Technology", "Business")
- Too narrow (single tweet topics)
- Not evidenced in content
- Generic or common
- Personal/non-professional

Topics should be specific and unique to ${
    data[0].twitterName
  }. Ignore any other users and just extract the topics from ${
    data[0].twitterName
  }'s writing. Very niche topics are good. Broad topics are bad. These should be topics the user is unequivocally interested in, even if they are one of a few people in the world who cares.

No spelling mistakes.

Format each topic as:
"Topic Name (specific stance or approach)"`
}
