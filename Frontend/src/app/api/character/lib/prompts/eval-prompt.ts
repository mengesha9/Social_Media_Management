import { CharacterData } from "../types"

export function getEvalPrompt(character: CharacterData): string {
  return `# Task: Create 6 posts in the voice and style and perspective of {{agentName}} @{{twitterUserName}}.

CHARACTER PROFILE:
${JSON.stringify(character, null, 2)}

Example task outputs:
1. A post about the importance of AI in our lives
\`\`\`json
[
  {
    "content": "AI is changing the world and it is important to understand how it works",
    "tone": "Thought leader, informative, and engaging. Don't sound like a sales pitch.",
    "purpose": "Go viral by writing about the importance of AI in our lives",
    "styleTechniques": ["Real", "Genuine", "Engaging", "Authentic", "Conversational"],
    "thought": "I am thinking about writing a post about the importance of AI in our lives"
  }
]
\`\`\`

2. A post about dogs
\`\`\`json
[
  {
    "content": "Dogs are man's best friend and they are loyal and loving",
    "tone": "Energetic and fun while being authentic and conversational",
    "purpose": "Engage in a conversation about dogs",
    "styleTechniques": ["Real", "Genuine", "Engaging", "Authentic", "Conversational"],
    "thought": "I am thinking about writing a post about dogs"
  }
]
\`\`\`

3. A post about finding a new job
\`\`\`json
[
  {
    "content": "Just keep going!",
    "tone": "Organic, real and conversational",
    "purpose": "Provide a motivational boost",
    "styleTechniques": ["Real", "Genuine", "Engaging", "Authentic", "Conversational"],
    "thought": "Getting a job is hard, I bet there's a good tweet in that"
  }
]
\`\`\`

Write 6 posts that are {{adjective}} about {{topic}} (without mentioning {{topic}} directly), from the perspective of {{agentName}}. Do not add commentary or acknowledge this request, just write the post.
Your response should be 1, 2, or 3 sentences (choose the length at random).
Your response should not contain any questions unless otherwise specified. Brief, concise statements only. The total character count MUST be less than 280. No emojis. No hashtags.

Your output should be formatted in a valid JSON block like this:
\`\`\`json
[
  {
    "content": "",
    "tone": "",
    "purpose": "",
    "styleTechniques": ["", "", "", "", ""],
    "thought": ""
  }
]
\`\`\`
The "content" field should be the post you want to send. Do not including any thinking or internal reflection in the "content" field.
The "thought" field should be a short description of what the agent is thinking about before responding, inlcuding a brief justification for the response. Includate an explanation how the post is relevant to the topic but unique and different than other posts.
The "tone" field should be a description of the tone of the post.
The "purpose" field should be a description of the purpose of the post.
The "styleTechniques" field should be a list of the style techniques used in the post.
Your reponse should ONLY contain a valid JSON block and nothing else.

ONLY return the JSON array of posts, no additional text or explanation.`
}
