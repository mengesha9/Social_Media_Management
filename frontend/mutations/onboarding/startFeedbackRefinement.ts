"use server"

import {
  AGENT_START_FEEDBACK_REFINEMENT_URL,
  AGENT_API_GENERATE_POSTS_URL,
  AGENT_API_GENERATE_REPLIES_URL,
} from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { fullFeedbackSchema } from "@/schemas/onboarding/feedback-schemas"
import {
  charactersTable,
  db,
  eq,
  onboardingTable,
  agentsTable,
  and,
  postFeedbackDisplayTable,
} from "@squib/db"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import z from "zod"

type GeneratedPost = {
  post: string
  thought: string
  selectedAdjective: string
  selectedTopic: string
}

type GeneratedReply = {
  originalPost: string
  reply: string
  thought: string
  selectedAdjective: string
  selectedTopic: string
}

export default async function startFeedbackRefinement(data: z.infer<typeof fullFeedbackSchema>) {
  try {
    const { data: user, error } = await getUserInfo({
      withOnboarding: true,
    })
    if (error || !user) {
      console.error("Failed to get user info")
      return { error: "Failed to get user info" }
    }

    const validatedData = fullFeedbackSchema.safeParse(data)
    if (!validatedData.success) {
      console.error(validatedData.error)
      return { error: "Invalid data" }
    }

    if (!user.onboarding || user.onboarding.length === 0) {
      console.error("No onboarding found")
      return { error: "No onboarding found" }
    }

    // Find the most recent onboarding record that has a characterId
    // This supports both old single-agent and new multi-agent flows
    const currentOnboarding = Array.isArray(user.onboarding)
      ? user.onboarding.find((o) => o.characterId && o.generationStatus !== "completed") ||
        user.onboarding[0]
      : user.onboarding

    if (!currentOnboarding) {
      console.error("No valid onboarding record found")
      return { error: "No valid onboarding record found" }
    }

    if (currentOnboarding.generationStatus === "refining") {
      console.error("Already refining, returning true but skipping")
      return { error: null }
    }

    if (!currentOnboarding.characterId) {
      console.error("No character found for onboarding")
      return { error: "No character found for onboarding" }
    }

    // find the agent associated with this user and character
    const agent = await db.query.agentsTable.findFirst({
      where: and(
        eq(agentsTable.userId, user.id),
        eq(agentsTable.characterId, currentOnboarding.characterId),
      ),
    })

    if (!agent) {
      console.error("No agent found for user and character")
      return { error: "No agent found for user and character" }
    }

    // get the character file for generating new content
    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.id, currentOnboarding.characterId),
    })

    if (!character) {
      console.error("No character found")
      return { error: "No character found" }
    }

    // format the data as expected by the sigma engine
    const requestBody = {
      agentId: agent.id,
      feedbackItems: validatedData.data,
      characterId: currentOnboarding.characterId,
    }

    // start feedback refinement
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10 * 60 * 1000) // 10 minute timeout

    try {
      const res = await fetchWithAuthServer(AGENT_START_FEEDBACK_REFINEMENT_URL, {
        method: "POST",
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      if (!res.ok) {
        const errorText = await res.text()
        console.error(`Failed to tell go api to start feedback refinement: ${errorText}`)
        return { error: "Failed to start feedback refinement" }
      }
    } catch (error: any) {
      clearTimeout(timeoutId)
      if (error.name === "AbortError") {
        console.error("Feedback refinement request timed out after 10 minutes")
        return { error: "Feedback refinement is taking longer than expected. Please try again." }
      }
      throw error
    }

    // generate new posts and replies with the refined character
    console.log("Feedback refinement successful, generating new posts and replies...")

    // get the SIGMA_SECRET for authentication
    const sigmaSecret = getPrivateEnv("SIGMA_SECRET")
    if (!sigmaSecret) {
      console.error("SIGMA_SECRET not found")
      return { error: "Configuration error" }
    }

    // create character file object from database character
    const characterFile = {
      name: character.name,
      bio: character.bio,
      lore: character.lore,
      adjectives: character.adjectives,
      knowledge: character.knowledge,
      topics: character.topics,
      postExamples: character.postExamples,
      messageExamples: character.messageExamples,
      style: character.style,
      system: character.system,
    }

    // generate posts and replies in parallel using direct fetch
    // Only generate replies for Twitter agents, not LinkedIn
    const fetchPromises = [
      fetch(AGENT_API_GENERATE_POSTS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sigmaSecret}`,
        },
        body: JSON.stringify({
          characterFile,
          n: 4,
          typicalPostLength: currentOnboarding.typicalPostLength,
          agentId: agent.id,
        }),
      })
    ]

    if (agent.client === 'twitter') {
      fetchPromises.push(
        fetch(AGENT_API_GENERATE_REPLIES_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sigmaSecret}`,
          },
          body: JSON.stringify({
            characterFile,
            n: 6,
            typicalReplyLength: currentOnboarding.typicalReplyLength,
            agentId: agent.id,
          }),
        })
      )
    }

    const responses = await Promise.all(fetchPromises)
    const [postsResponse, repliesResponse] = [
      responses[0],
      agent.client === 'twitter' ? responses[1] : { ok: true, json: async () => [] }
    ]

    if (!postsResponse.ok || (!repliesResponse.ok && agent.client === 'twitter')) {
      console.error("Failed to generate posts or replies")
      console.error(
        `Posts response: ${postsResponse.status}, Replies response: ${agent.client === 'twitter' ? repliesResponse.status : 'skipped (LinkedIn)'}`,
      )

      // for debugging
      if (!postsResponse.ok) {
        const postsErrorText = await postsResponse.text()
        console.error(`Posts error: ${postsErrorText}`)
      }
      if (!repliesResponse.ok && agent.client === 'twitter') {
        const repliesErrorText = await repliesResponse.text()
        console.error(`Replies error: ${repliesErrorText}`)
      }
    } else {
      try {
        // Parse the responses
        const postsData = await postsResponse.json()
        const repliesData = await repliesResponse.json()

        const generatedPosts: GeneratedPost[] = postsData.posts || []
        const generatedReplies: GeneratedReply[] = repliesData.replies || []

        // Clear old display items for this specific character and insert new ones
        await db
          .delete(postFeedbackDisplayTable)
          .where(eq(postFeedbackDisplayTable.characterId, currentOnboarding.characterId))

        const newPosts = generatedPosts.map((post) => ({
          userId: user.id,
          characterId: character.id,
          type: "post" as const,
          replyingTo: null,
          post: post.post,
          thought: post.thought,
          selectedAdjective: post.selectedAdjective,
          topic: post.selectedTopic,
        }))

        const newReplies = generatedReplies.map((reply) => ({
          userId: user.id,
          characterId: character.id,
          type: "reply" as const,
          replyingTo: reply.originalPost,
          post: reply.reply,
          thought: reply.thought,
          selectedAdjective: reply.selectedAdjective,
          topic: reply.selectedTopic,
        }))

        // Insert all new content
        if (newPosts.length > 0 || newReplies.length > 0) {
          await db.insert(postFeedbackDisplayTable).values([...newPosts, ...newReplies])
          console.log(
            `Successfully stored ${newPosts.length} posts and ${newReplies.length} replies`,
          )
        }
      } catch (parseError) {
        console.error("Failed to parse generated content or store in database:", parseError)
      }
    }

    return { success: true }
  } catch (error) {
    console.error(error)
    return { error: "Failed to start feedback refinement" }
  }
}
