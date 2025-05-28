import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets"

interface PostPrompt {
  name: string
  twitterUsername: string
  character: TargetCharacterAttributes
}

export default function postPrompt(data: PostPrompt) {
  const randomAdjective =
    data.character.adjectives[
      Math.floor(Math.random() * data.character.adjectives.length)
    ]
  const randomTopic =
    data.character.knowledge[
      Math.floor(Math.random() * data.character.knowledge.length)
    ]
  return `# Task: Create a post in the voice and style and perspective of ${data.name} @${data.twitterUsername}.

Example task outputs:
1. A post about the importance of AI in our lives
<response>
  <thought>I am thinking about writing a post about the importance of AI in our lives</thought>
  <post>AI is changing the world and it is important to understand how it works</post>
  <imagePrompt>A futuristic cityscape with flying cars and people using AI to do things</imagePrompt>
</response>

2. A post about dogs
<response>
  <thought>I am thinking about writing a post about dogs</thought>
  <post>Dogs are man's best friend and they are loyal and loving</post>
  <imagePrompt>A dog playing with a ball in a park</imagePrompt>
</response>

3. A post about finding a new job
<response>
  <thought>Getting a job is hard, I bet there's a good tweet in that</thought>
  <post>Just keep going!</post>
  <imagePrompt>A person looking at a computer screen with a job search website</imagePrompt>
</response>

# About ${data.name}
## ${data.name}'s bio: ${data.character.bio.join(", ")}
## ${data.name}'s backstory and background: ${data.character.lore.join(", ")}
## ${data.name} could be described as: ${data.character.adjectives.join(", ")}
## ${data.name} knows about: ${data.character.knowledge.join(", ")}

# Post directions for ${data.name}:
${data.character.style.post.join(", ")}, ${data.character.style.all.join(", ")}

# Example posts for ${data.name}:
${data.character.postExamples.join("\n")}

# About the character
${data.character.system}

# Example posts
${data.character.postExamples.join("\n")}

Write a post that is ${randomAdjective} about ${randomTopic} (without mentioning ${randomTopic} directly), from the perspective of ${data.name}. Do not add commentary or acknowledge this request, just write the post.
Your response should be 1, 2, or 3 sentences (choose the length at random).
Your response should not contain any questions. Brief, concise statements only. The total character count MUST be less than 280. No emojis. Use \\n\\n (double spaces) between statements if there are multiple statements in your response.


Your output should be formatted in XML like this:
<response>
  <thought>Your thought here</thought>
  <post>Your post text here</post>
  <imagePrompt>Optional image prompt here</imagePrompt>
</response>

The "post" field should be the post you want to send. Do not including any thinking or internal reflection in the "post" field.
The "imagePrompt" field is optional and should be a prompt for an image that is relevant to the post. It should be a single sentence that captures the essence of the post. ONLY USE THIS FIELD if it makes sense that the post would benefit from an image.
The "thought" field should be a short description of what the agent is thinking about before responding, inlcuding a brief justification for the response. Includate an explanation how the post is relevant to the topic but unique and different than other posts.
Your reponse should ONLY contain the XML block.`
}
