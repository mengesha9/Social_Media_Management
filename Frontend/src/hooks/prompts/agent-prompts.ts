import { EXAMPLE_PERSONA } from '@/lib/constants/persona-data';

const createUrlPrompt = (urlsPrompt: string) => `
      Given these professional profile links:
      ${urlsPrompt || ''}
  
      Please analyze these profiles and create a detailed persona configuration that matches the format and level of detail shown in the example below. Generate ALL fields based on the information found in these profiles. The configuration should reflect the professional background, interests, and personality shown in these profiles.
  
  Here's an example of the level of detail and creativity expected (this is for a Trump persona):
  
  ${JSON.stringify(EXAMPLE_PERSONA, null, 2)}
  
  Please create a similarly detailed configuration for the person described in the provided URLs. Ensure your response:
  1. Matches the exact JSON structure shown above
  2. Has similar depth in topics and adjectives (20+ of each)
  3. Has detailed style guidelines
  4. Creates an engaging and unique persona
  5. Includes creative but relevant bio/lore/knowledge based on their background
  6. Maintains the same modelProvider and settings values
  
  Return ONLY the JSON object, no additional text.`;

export { createUrlPrompt };
