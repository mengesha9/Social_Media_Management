import callLLM from "@squib/llm"
import z from "zod"
import { LinkedInPost } from "../../platforms/linkedin/types"
import { CharacterFileData, GenerationError } from "../client"

const topicResponseSchema = z.array(z.string())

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

export default async function generateTopics(data: CharacterFileData) {
  const promptData = {
    name: data.onboarding.name,
    twitterBio: null as string | null,
    twitter: null as string[] | null,
    linkedIn: null as LinkedInDataForPrompt | null,
    linkedinPosts: null as string[] | null,
  }

  // Process Twitter data
  if (data.onboarding.mainTwitterAccount && data.twitterData) {
    const mainAccountData = data.twitterData.find(
      (result) => result.username === data.onboarding.mainTwitterAccount,
    )
    if (mainAccountData) {
      promptData.twitterBio = mainAccountData.bio
      if (mainAccountData.tweets.length >= 5) {
        // Get up to 50 tweets from main account
        promptData.twitter = mainAccountData.tweets.slice(0, 50).map((tweet) => tweet.fullText)
      }
    }
  }

  // If no main account tweets or not enough, use other accounts
  if ((!promptData.twitter || promptData.twitter.length < 5) && data.twitterData) {
    promptData.twitter = data.twitterData
      .flatMap((result) => result.tweets.map((tweet) => tweet.fullText))
      .sort(() => Math.random() - 0.5)
      .slice(0, 50)
  }

  // Process LinkedIn profile data
  if (data.linkedinProfile) {
    const profile = data.linkedinProfile
    promptData.linkedIn = {
      about: profile.about || "",
      experience:
        profile.experience?.slice(0, 5)?.map((exp) => ({
          company: exp.company,
          title: exp.title,
          description: exp.description || "",
          skills:
            exp.description
              ?.match(/Skills:.*$/)?.[0]
              ?.replace("Skills:", "")
              .split(" � ") || [],
          duration: exp.duration || `${exp.start_date} - ${exp.end_date}`,
          isCurrent: exp.end_date === "Present",
        })) || [],
      skills:
        profile.educations_details
          ?.match(/Skills:.*$/)?.[0]
          ?.replace("Skills:", "")
          .split("|") || [],
    }
  }

  // Process LinkedIn posts
  if (data.linkedinTimeline && data.linkedinTimeline.length > 0) {
    promptData.linkedinPosts = data.linkedinTimeline
      .filter((post: LinkedInPost) => post.post_text && post.post_text.trim().length > 0)
      .slice(0, 30)
      .map((post: LinkedInPost) => post.post_text || "")
  }

  // Check if we have sufficient data
  const hasData =
    promptData.twitter?.length ||
    promptData.linkedinPosts?.length ||
    promptData.linkedIn ||
    data.onboarding.shortDescription ||
    data.onboarding.background

  if (!hasData) {
    throw new GenerationError("topics - insufficient data")
  }

  const prompt = `Analyze the information about ${promptData.name} to identify the main topics they discuss and are interested in.
    
    ${promptData.twitterBio ? `Twitter profile bio: ${promptData.twitterBio}` : ""}
    ${
      promptData.twitter && promptData.twitter.length > 0
        ? `Twitter posts:
${promptData.twitter.join("\n")}`
        : ""
    }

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
        `,
          )
          .join("\n")}
        Skills: ${promptData.linkedIn.skills?.join(", ")}
        `
        : ""
    }

    ${
      promptData.linkedinPosts && promptData.linkedinPosts.length > 0
        ? `LinkedIn posts:
${promptData.linkedinPosts.join("\n\n")}`
        : ""
    }

    The user that we are generating topics for also provided these responses to our questions:
    ${data.onboarding.shortDescription ? `In 1-3 sentences, what ${data.onboarding.personalOrBrand === "personal" ? "do you" : "does your organization"} do?: ${data.onboarding.shortDescription}` : ""}
    ${data.onboarding.background ? `Briefly, what is your background?: ${data.onboarding.background}` : ""}
    ${data.onboarding.serviceDescription ? `If applicable what is the main service or value you offer?: ${data.onboarding.serviceDescription}` : ""}
    ${data.onboarding.additionalReferencesInfo ? `Anything else you would like us to know about: ${data.onboarding.additionalReferencesInfo}` : ""}

    Generate 20-30 topics that this person frequently discusses. These should be specific enough to be useful for content generation but broad enough to cover their range of interests.
    
    IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<string[]>(prompt, {
    apiKey: process.env.CEREBRAS_API_KEY!,
    provider: "cerebras",
    maxTokens: 3000,
    zodSchema: topicResponseSchema,
  })

  if (!response || response.length === 0) {
    throw new GenerationError("topics")
  }

  return response
}
