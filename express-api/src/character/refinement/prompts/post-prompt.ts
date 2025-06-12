import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets";

interface PostPrompt {
  name: string;
  twitterUsername: string;
  character: TargetCharacterAttributes;
  adjective: string;
  adjectiveExamples?: string[];
}

export default function postPrompt(data: PostPrompt) {
  const randomTopic =
    data.character.topics[
      Math.floor(Math.random() * data.character.topics.length)
    ];

  // Use adjective-specific examples if provided, otherwise fall back to general examples
  const adjectiveExamples =
    data.adjectiveExamples && data.adjectiveExamples.length > 0
      ? data.adjectiveExamples.slice(0, 5).join("\n")
      : data.character.postExamples
          .filter(
            (_, index) =>
              index % Math.floor(data.character.postExamples.length / 5) === 0
          )
          .slice(0, 3)
          .join("\n");

  const prompt = `# Task: Create a post in the voice and style and perspective of ${data.name} @${data.twitterUsername}.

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

# Example posts that show ${data.name} being ${data.adjective}:
${adjectiveExamples}

# About the character
${data.character.system}

# Topics ${data.name} often discusses:
${data.character.topics.join(", ")}

Write a post from the perspective of ${data.name} that naturally embodies their ${data.adjective} nature while discussing something related to ${randomTopic} or their interests. The post should feel authentic to how ${data.name} would naturally express themselves.

Focus on:
- Writing in ${data.name}'s authentic voice and style
- Naturally incorporating their ${data.adjective} personality trait
- Discussing ${randomTopic} if it fits naturally, or pivoting to related interests
- Matching the tone and style of their example posts

Do not:
- Force the adjective or topic if it feels unnatural
- Mention the adjective or topic directly
- Add commentary or acknowledge this request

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
The "thought" field should be a short description of what the agent is thinking about before responding, including how they're embodying their ${data.adjective} trait in this post.
Your reponse should ONLY contain the XML block.`;

  return {
    adjective: data.adjective,
    prompt,
  };
}
