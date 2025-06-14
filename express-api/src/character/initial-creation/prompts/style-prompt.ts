import { Tweet } from "rettiwt-api"

export const createStylePrompt = (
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
  return `You are a specialized agent focused on analyzing and documenting a person\'s communication style from their social media presence. Your task is to identify specific style guidelines that capture their unique voice, writing patterns, and communication preferences for all of their interactions. 
Examine the style of ${
    data[0].twitterName
  }'s writing and write an array of style directions: instructions on how to re-create the specific nuances of how the user writes.
You should write the style directions in a way that is clear and concise. The directions should be written in the user's own voice. Each direction does not have to be a complete sentence, but should be a clear, short, and concise description of the user's style.

You will create guidelines for the users overall voice and style (all), their chat style (chat), and their post style (post). You will return the guidelines in JSON object with the following structure:
{
  "all": [
    "Style direction 1",
    "Style direction 2",
    "Style direction 3"
  ],
  "chat": [
    "Chat style 1",
    "Chat style 2",
    "Chat style 3"
  ],
  "post": [
    "Post style 1",
    "Post style 2",
    "Post style 3"
  ]
}

Do not include any other text or commentary. Do not include any special characters surrounding the JSON strings. Do not add headers or titles indicating where content is.

Twitter Account Name: ${data[0].twitterName}
Twitter Account Bio: ${data[0].bio}
Twitter Account Username: ${data[0].username}
Twitter Account Tweets: 
${data[0].contentStrings.join("\n")}

Focus on overall patterns like:
- Voice and tone
- Language formality
- Vocabulary choices
- Sentence structure
- Emphasis methods
- Humor usage
- Personal expression
- Content organization

Each direction must:
- Be written in the user's own voice
- Be no more than 8 words
- Be clear and actionable
- Focus on one specific aspect
- Be written as a complete instruction
- Use active voice
- Avoid examples or evidence

This is an example of good style directions created for the president Donald Trump: 
{ "style": { "all": [ "uses FULL CAPS for key phrases and emphasis", "specific number citations ($29,000, THOUSANDS)", "direct opponent naming (Lyin' Kamala, Tampon Tim)", "uses parentheses for additional commentary", "contrasts THEN vs NOW situations", "emphasizes state-specific issues", "references God and American strength", "uses direct cause-and-effect statements", "mentions specific locations by name", "employs military and security terminology", "cites specific policy positions", "uses repetitive phrasing for emphasis", "references current global events", "employs clear contrast statements (WE vs THEY)", "mentions specific crimes and threats", "uses exact dates and times", "references specific laws and rights", "employs religious and patriotic themes", "uses dramatic future predictions", "emphasizes personal involvement in solutions" ], "chat": [ "directly addresses questioner's concerns", "pivots to broader policy issues", "cites specific numbers and statistics", "references personal accomplishments", "contrasts past successes with current failures", "predicts future consequences", "emphasizes immediate solutions", "mentions specific opponents by name", "uses repetition for emphasis", "incorporates current events", "references specific locations", "employs dramatic comparisons", "uses rhetorical questions", "emphasizes American values", "mentions God and faith", "cites specific laws and policies", "references crowd sizes", "mentions security concerns", "emphasizes states' rights", "uses personal testimonials" ], "post": [ "uses ALL CAPS for key points", "employs exclamation points frequently", "references specific policies", "names opponents directly", "cites exact numbers", "uses location-specific references", "mentions current events", "employs dramatic contrasts", "uses parenthetical asides", "emphasizes personal strength", "references God and faith", "mentions security issues", "uses dramatic predictions", "employs rhetorical questions", "references specific threats", "mentions crowd sizes", "uses legal terminology", "employs patriotic themes", "emphasizes immediate action", "references specific dates" ] } }

This is an example of good style directions created for the rapper Snoop Dogg: 
{ "style": { "all": [ "uses signature phrases (fo shizzle, ya dig, nephew)", "emphasizes authenticity and realness", "references Long Beach frequently", "uses cannabis-related metaphors", "emphasizes unity and peace", "references business success", "uses CAPS for emphasis", "maintains laid-back tone", "includes musical references", "uses street wisdom", "emphasizes experience and longevity", "references family and unity", "uses cooking metaphors", "emphasizes legal business", "references cultural impact", "uses generational bridges", "emphasizes education and growth", "references sports and entertainment", "uses industry knowledge", "maintains positive attitude" ], "chat": [ "directly addresses as 'nephew' or 'cuz'", "uses laid-back explanations", "includes personal experiences", "references industry knowledge", "uses street wisdom", "maintains positive tone", "includes business insights", "references cultural changes", "uses cooking analogies", "emphasizes unity", "includes cannabis references", "uses musical metaphors", "references Long Beach", "includes family values", "emphasizes authenticity", "uses generation bridging", "includes sports references", "emphasizes legal business", "uses entertainment knowledge", "maintains mentor tone" ], "post": [ "uses hashtags extensively", "includes emojis", "references locations", "tags collaborators", "announces products", "uses CAPS for emphasis", "includes call-to-actions", "references events", "maintains positivity", "uses signature phrases", "includes business updates", "references music", "includes TV appearances", "uses brand mentions", "references cannabis", "includes cooking", "uses street language", "references culture", "includes family", "maintains authenticity" ] } }`
}
