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

// for this we are only using tweets from the main user, bc its only topics they want to talk about
// we are also using their linkedin if supplied
// we are also using their form responses if supplied
export default async function generateTopics(data: CharacterFileData) {
  const promptData = {
    name: data.user.onboarding.name,
    twitterBio: null as string | null,
    twitter: null as string[] | null,
    linkedIn: null as LinkedInDataForPrompt | null,
  }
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
