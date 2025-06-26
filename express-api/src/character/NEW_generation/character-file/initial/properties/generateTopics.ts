import CHARACTER_GEN_CONFIG from "../../../character-gen-config"
import callLLMWithRetry from "../../../utils/callLLMWithRetry"
import { CharacterFileData } from "../createInitialCharacterFile"

type LinkedInDataForPrompt = {
  about: string
  experience: {
    company: string
    title: string
    description: string
    skills: string[]
    duration: string
    isCurrent: boolean
  }[]
  skills: string[]
}

async function extractTopicRelevantInfo(fileContent: string, userName: string) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength
      ? fileContent.substring(0, maxLength) + "..."
      : fileContent

  const extractionPrompt = `Analyze the following document content and extract information that would be relevant for identifying topics that ${userName} discusses or is interested in.

Document content:
${truncatedContent}

Extract and return information about:
1. Subject areas, industries, or fields mentioned
2. Projects, initiatives, or work discussed
3. Technologies, tools, or methodologies referenced
4. Interests, hobbies, or passion areas
5. Professional expertise areas
6. Themes or recurring concepts

Focus on identifying what topics this person would likely discuss based on the content. Return specific, actionable topic areas.

Return 2-4 topics. If no relevant topics can be extracted, return an empty array: []

Also return a summary of the file. This summary should be between 3-5 sentences and should be a summary of the contents, theme, and purpose of the file.

IMPORTANT: Return ONLY a valid JSON object of the summary and strings containing the topic-relevant information. No other text or explanation. Format: { "summary" : "summary of the file" , "topics" : ["topic1", "topic2", "topic3"] }`

  const response = await callLLMWithRetry<{
    summary: string
    topics: string[]
  }>(
    extractionPrompt,
    4000,
    false,
    `Return ONLY valid JSON. No other text, formatting, or explanation. Format: { "summary" : "summary of the file" , "topics" : ["topic1", "topic2", "topic3"] }`
  )

  if (!response) {
    console.log(
      `[Extract Topic Info] Failed to extract topic information from file`
    )
    return null
  }

  return response
}

// for this we are only using tweets from the main user, bc its only topics they want to talk about
// we are also using their linkedin if supplied
// we are also using their form responses if supplied
// we are also using their uploaded files if supplied
export default async function generateTopics(data: CharacterFileData) {
  const promptData = {
    name: data.user.onboarding.name,
    twitterBio: null as string | null,
    twitter: null as string[] | null,
    linkedIn: null as LinkedInDataForPrompt | null,
    fileTopics: null as { summary: string; topics: string[] }[] | null,
  }

  const fileParsePromises = data.files.map(async (fileContent, index) => {
    const topicInfo = await extractTopicRelevantInfo(
      fileContent,
      data.user.onboarding.name
    )
    return topicInfo
  })

  const fileParseResults = await Promise.all(fileParsePromises)
  promptData.fileTopics = fileParseResults.filter((result) => result !== null)

  if (data.user.onboarding.mainTwitterAccount && data.tweets) {
    const targetTwitterItem = data.tweets.find(
      (tweet) => tweet.username === data.user.onboarding.mainTwitterAccount
    )
    if (targetTwitterItem && targetTwitterItem.selectedTweets.length >= 5) {
      promptData.twitterBio = targetTwitterItem.bio
      promptData.twitter = targetTwitterItem.selectedTweets
    } else {
      if (data.user.onboarding.otherTwitterAccounts.length > 0) {
        promptData.twitter =
          data.tweets
            ?.flatMap((tweet) => tweet.selectedTweets)
            .sort(() => Math.random() - 0.5)
            .slice(0, 50) || null
      }
    }
  } else if (data.user.onboarding.otherTwitterAccounts.length > 0) {
    promptData.twitter =
      data.tweets
        ?.flatMap((tweet) => tweet.selectedTweets)
        .sort(() => Math.random() - 0.5)
        .slice(0, 50) || null
  }

  if (data.linkedinData) {
    promptData.linkedIn = {
      about: data.linkedinData.about || "",
      experience:
        data.linkedinData.experiences?.map((experience) => {
          return {
            company: experience.company,
            title: experience.title,
            description: experience.description,
            skills: experience.skills?.split(" · "),
            duration: experience.duration,
            isCurrent: experience.is_current,
          }
        }) || [],
      skills: data.linkedinData.skills?.split("|") || [],
    }
  }

  const prompt = `Analyze the information about ${promptData.name} to identify the main topics they discuss and are interested in.
    
    ${promptData.twitterBio ? `Twitter profile bio: ${promptData.twitterBio}` : ""}
    ${promptData.twitter ? `Twitter posts: ${promptData.twitter?.join("\n")}` : ""}

    ${
      promptData.linkedIn
        ? `LinkedIn profile information: 
        About: ${promptData.linkedIn.about}
        Experiences: ${promptData.linkedIn.experience
          .map(
            (experience) => `
            ${experience.isCurrent ? "Currently working at" : "Past experience at"}
            Company: ${experience.company}
            Title: ${experience.title}
            Description: ${experience.description}
            Skills: ${experience.skills?.join(", ")}
            Duration: ${experience.duration}
        `
          )
          .join("\n")}
        Skills: ${promptData.linkedIn.skills?.join(", ")}
        `
        : ""
    }

    The user that we are generating topics for also provided these responses to our questions:
    ${data.user.onboarding.shortDescription ? `In 1-3 sentences, what ${data.user.onboarding.personalOrBrand === "personal" ? "do you" : "does your organization"} do?: ${data.user.onboarding.shortDescription}` : ""}
    ${data.user.onboarding.background ? `Briefly, what is your background?: ${data.user.onboarding.background}` : ""}
    ${data.user.onboarding.serviceDescription ? `If applicable what is the main service or value you offer?: ${data.user.onboarding.serviceDescription}` : ""}

    ${data.user.onboarding.additionalReferencesInfo ? `Anything else you would like us to know about: ${data.user.onboarding.additionalReferencesInfo}` : ""}

    ${
      promptData.fileTopics && promptData.fileTopics.length > 0
        ? `${promptData.name} added these files to give more context about their interests, expertise, and themselves. A list of the topics extracted from each file and a summary of each file is provided below:
        
    ${promptData.fileTopics.map((file, index) => {
      return `
        File ${index + 1} Summary: ${file.summary}
        File ${index + 1} Topics: ${file.topics.join(", ")}
      `
    })}`
        : ""
    }

    Generate 20-30 topics that this person frequently discusses. These should be specific enough to be useful for content generation but broad enough to cover their range of interests.
    
    IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["topic1", "topic2", "topic3"]`

  const response = await callLLMWithRetry<string[]>(
    prompt,
    3000,
    false,
    `
    Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["topic1", "topic2", "topic3"]
  `
  )
  if (!response) {
    console.log("[Generate Topics] Failed to generate topics")
    return []
  }
  return response
}
