import { agentData, templateData } from "../constants"
import {
  BuildSchema,
  CharacterEvaluation,
  EvaluationPost,
  EvaluationData,
} from "../types"
import { HttpStatusCode } from "../enums"
import { User } from "@supabase/supabase-js"
import { checkout } from "@/features/stripe/stripe"
import { loadStripe, StripeCheckoutSession } from "@stripe/stripe-js"
import {
  addHiddenStyleAttributes,
  addHiddenSystemInstructions,
} from "../utils/hidden-instructions"

type BuildActionFunctions = {
  getAgent: (
    agentId: string,
    user: User
  ) => Promise<{
    status: number
    data?: BuildSchema
    error?: string
  }>
  getTemplate: (
    templateId: string,
    user: User
  ) => Promise<{
    status: number
    data?: BuildSchema
    error?: string
  }>
  onScrape: (body: BuildSchema) => Promise<{
    status: number
    data?: BuildSchema | string
    error?: string
    jobId?: string
  }>
  onEvaluateCharacter: (body: BuildSchema) => Promise<{
    status: number
    data?: string
    error?: string
  }>
  onEvaluatePosts: (characterId: string) => Promise<{
    status: number
    data?: EvaluationPost[]
    error?: string
  }>
  onRevalidateCharacter: (
    characterId: string,
    feedback: CharacterEvaluation
  ) => Promise<{
    status: number
    data?: EvaluationPost[]
    error?: string
  }>
  onDeploy: (
    body: BuildSchema,
    user: User,
    mode: "build" | "clone" | "modify"
  ) => Promise<{
    status: number
    data?: string
    error?: string
  }>
  onPayment: (
    plan: "monthly" | "hourly",
    email: string
  ) => Promise<{
    status: number
    data?: boolean
    error?: string
  }>
  pollScrapeJob: (jobId: string) => Promise<{
    status: number
    data?: BuildSchema | any
    error?: string
    progress?: number
    state?: string
  }>
}

export const buildAction: BuildActionFunctions = {
  getAgent: async (
    agentId: string,
    user: User
  ): Promise<{
    status: number
    data?: BuildSchema
    error?: string
  }> => {
    console.log("Getting agent: ", agentId)
    console.log("User: ", user)

    // TODO: Get the agent

    // TODO: Refactor the data to match the build schema

    return {
      status: HttpStatusCode.OK,
      data: agentData as BuildSchema,
    }
  },
  getTemplate: async (
    templateId: string,
    user: User
  ): Promise<{
    status: number
    data?: BuildSchema
    error?: string
  }> => {
    console.log("Getting template: ", templateId)
    console.log("User: ", user)

    // TODO: Get the template

    // TODO: Refactor the data to match the build schema

    // TODO: Return the data

    return {
      status: HttpStatusCode.OK,
      data: templateData as BuildSchema,
    }
  },
  onScrape: async (
    body: BuildSchema
  ): Promise<{
    status: number
    data?: BuildSchema | string
    error?: string
    jobId?: string
  }> => {
    try {
      const twitterUsername =
        body.twitterAccount && body.twitterAccount.length > 0
          ? body.twitterAccount[0]
          : body.username

      const requestData = {
        username: twitterUsername,
        websites: body.websites || [],
      }

      const response = await fetch(
        "http://localhost:8080/twitter-scraper/jobs",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-User-ID": "e2b4af4f-28a9-4fe5-8b30-f40105efbbdf",
          },
          body: JSON.stringify(requestData),
        }
      )

      if (!response.ok) {
        const errorText = await response.text()
        return {
          status: response.status,
          error: `Failed to submit scraping job: ${errorText}`,
        }
      }

      const jobData = await response.json()

      return {
        status: HttpStatusCode.OK,
        jobId: jobData.jobId,
        data: "Scraping job submitted successfully",
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
  onEvaluateCharacter: async (
    body: BuildSchema
  ): Promise<{
    status: number
    data?: string
    error?: string
  }> => {
    const evaluationData: EvaluationData = {
      name: body.name,
      bio: body.bio,
      system: addHiddenSystemInstructions(body.system),
      lore: body.lore,
      postExamples: body.postExamples,
      messageExamples: body.messageExamples,
      adjectives: body.adjectives,
      knowledge: body.knowledge,
      topics: body.topics,
      styleAll: addHiddenStyleAttributes(body.styleAll),
      stylePost: addHiddenStyleAttributes(body.stylePost),
      styleChat: addHiddenStyleAttributes(body.styleChat),
      model: body.model,
    }

    try {
      const characterResponse = await fetch("/api/character/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(evaluationData),
      })

      if (!characterResponse.ok) {
        return {
          status: HttpStatusCode.BAD_REQUEST,
          error: "Failed to create character",
        }
      }

      const characterData = await characterResponse.json()

      return {
        status: HttpStatusCode.OK,
        data: characterData.characterId,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
  onEvaluatePosts: async (
    characterId: string
  ): Promise<{
    status: number
    data?: EvaluationPost[]
    error?: string
  }> => {
    try {
      const postsResponse = await fetch("/api/character/eval", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ characterId }),
      })

      if (!postsResponse.ok) {
        return {
          status: HttpStatusCode.BAD_REQUEST,
          error: "Failed to generate posts",
        }
      }

      const postsData = await postsResponse.json()

      return {
        status: HttpStatusCode.OK,
        data: postsData,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
  onRevalidateCharacter: async (
    characterId: string,
    feedback: CharacterEvaluation
  ): Promise<{
    status: number
    data?: EvaluationPost[]
    error?: string
  }> => {
    try {
      const response = await fetch("/api/character/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ characterId, feedback }),
      })

      if (!response.ok) {
        return {
          status: HttpStatusCode.BAD_REQUEST,
          error: "Failed to update character",
        }
      }

      const updatedPosts = await response.json()

      return {
        status: HttpStatusCode.OK,
        data: updatedPosts,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
  onDeploy: async (
    body: BuildSchema,
    user: User,
    mode: "build" | "clone" | "modify"
  ): Promise<{
    status: number
    data?: string
    error?: string
  }> => {
    try {
      console.log("Deploying agent: ", body)
      console.log("User: ", user)
      console.log("Mode: ", mode)
      console.log("Message Examples from form:", body.messageExamples)

      if (!body) {
        return {
          status: HttpStatusCode.BAD_REQUEST,
          error: "No form data provided",
        }
      }

      const filteredMessageExamples =
        body.messageExamples?.filter(
          (example) => example && typeof example === "object"
        ) || []

      console.log("Filtered message examples:", filteredMessageExamples)

      let formattedMessageExamples: any[][] = []

      if (filteredMessageExamples.length > 0) {
        console.log(
          "Original message example format (first example):",
          JSON.stringify(filteredMessageExamples[0], null, 2)
        )

        const fixedExamples = filteredMessageExamples.map((example, index) => {
          const user =
            index % 2 === 0 ? "community_member" : body.name || "itzsuds"

          let content
          if (
            typeof example.content === "object" &&
            example.content !== null &&
            "text" in example.content
          ) {
            content = example.content
          } else {
            content = {
              text:
                typeof example.content === "string"
                  ? example.content
                  : String(example.content || ""),
            }
          }

          return {
            user: user,
            content: content,
          }
        })

        const formattedExamples = fixedExamples

        formattedMessageExamples = [formattedExamples]
        console.log(
          "Final formatted message examples:",
          JSON.stringify(formattedMessageExamples, null, 2)
        )
      }

      // Prepare the data to be sent to the backend
      const agentData = {
        name: body.name,
        bio: Array.isArray(body.bio) ? body.bio : [body.bio], // Ensure bio is an array
        system: addHiddenSystemInstructions(body.system),
        lore: body.lore || [],
        postExamples: body.postExamples || [],
        messageExamples: formattedMessageExamples,
        adjectives: body.adjectives || [],
        knowledge: body.knowledge || [],
        topics: body.topics || [],
        style: {
          all:
            body.styleAll && body.styleAll.length > 0
              ? addHiddenStyleAttributes(body.styleAll)
              : addHiddenStyleAttributes(["bold", "confident", "direct"]),
          chat:
            body.styleChat && body.styleChat.length > 0
              ? addHiddenStyleAttributes(body.styleChat)
              : addHiddenStyleAttributes([
                  "conversational",
                  "helpful",
                  "friendly",
                ]),
          post:
            body.stylePost && body.stylePost.length > 0
              ? addHiddenStyleAttributes(body.stylePost)
              : addHiddenStyleAttributes([
                  "engaging",
                  "informative",
                  "concise",
                ]),
        },
        modelProvider:
          body.model && body.model.includes("claude")
            ? "anthropic"
            : "together",
        settings: {
          model: body.model || "claude-3-sonnet-20240229",
          POST_INTERVAL_MIN: body.postRange?.min?.toString() || "20",
          POST_INTERVAL_MAX: body.postRange?.max?.toString() || "80",
          TWITTER_USERNAME: body.username || "",
          TWITTER_PASSWORD: body.password || "",
          TWITTER_EMAIL: body.email || "",
          TWITTER_DRY_RUN: "false",
        },
        clients: ["twitter"], // Default to Twitter client
        plugins: [], // Empty plugins array
        linkedin: "", // Empty LinkedIn field
        website: "", // Empty website field
      }

      console.log("Processed messageExamples:", agentData.messageExamples)
      console.log(
        "Final agent data being sent to backend:",
        JSON.stringify(agentData, null, 2)
      )

      const finalAgentData = { ...agentData }

      if (
        Array.isArray(finalAgentData.messageExamples) &&
        finalAgentData.messageExamples.length > 0 &&
        Array.isArray(finalAgentData.messageExamples[0])
      ) {
        finalAgentData.messageExamples = [
          finalAgentData.messageExamples[0].map((example, index) => {
            const userValue =
              example.user ||
              (index % 2 === 0
                ? "community_member"
                : finalAgentData.name || "itzsuds")

            if (typeof example.content === "string") {
              return {
                user: userValue,
                content: {
                  text: example.content,
                },
              }
            }

            if (
              example.content &&
              typeof example.content === "object" &&
              !example.content.text
            ) {
              return {
                user: userValue,
                content: {
                  text: JSON.stringify(example.content),
                },
              }
            }

            return {
              user: userValue,
              content:
                typeof example.content === "string"
                  ? { text: example.content }
                  : example.content &&
                      typeof example.content === "object" &&
                      example.content.text
                    ? example.content
                    : { text: JSON.stringify(example.content || "") },
            }
          }),
        ]

        console.log(
          "Final messageExamples after second transformation:",
          JSON.stringify(finalAgentData.messageExamples, null, 2)
        )
      }

      let requestBody: string

      if (
        finalAgentData.messageExamples &&
        Array.isArray(finalAgentData.messageExamples) &&
        finalAgentData.messageExamples.length > 0 &&
        Array.isArray(finalAgentData.messageExamples[0])
      ) {
        const stringified = JSON.stringify(finalAgentData)
        requestBody = stringified.replace(
          /"user":""/g,
          `"user":"community_member"`
        )

        if (stringified !== requestBody) {
          console.log("Applied emergency fix to ensure no empty user values")
        }

        console.log(
          "Final agent data being sent (with user fix):",
          requestBody.substring(0, 200) + "..."
        )
      } else {
        requestBody = JSON.stringify(finalAgentData)
        console.log(
          "Final agent data being sent (stringified):",
          requestBody.substring(0, 200) + "..."
        )
      }

      console.log("Request body length:", requestBody.length)

      try {
        const response = await fetch(
          "http://localhost:8080/user/agent/create",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-User-ID": user.id,
            },
            body: requestBody,
          }
        )

        console.log("Response status:", response.status)

        if (!response.ok) {
          const errorText = await response.text()
          console.error("Error response text:", errorText)
          console.error("Response status code:", response.status)

          let errorMessage = "Failed to deploy agent"

          try {
            const errorData = JSON.parse(errorText)
            errorMessage = errorData.message || errorMessage
            console.error("Parsed error data:", errorData)
          } catch (e) {
            // If the response is not JSON, use the raw text
            errorMessage = errorText || errorMessage
            console.error("Error parsing error response:", e)
          }

          console.error("Deploy error:", errorMessage)

          return {
            status: response.status,
            error: errorMessage,
          }
        }

        const responseText = await response.text()
        console.log("Response text:", responseText)

        // Handle empty response
        if (!responseText || responseText.trim() === "") {
          console.log("Empty response received, but status was OK")
          return {
            status: HttpStatusCode.OK,
            data: "Agent created successfully",
          }
        }

        let responseData
        try {
          responseData = JSON.parse(responseText)
          console.log("Parsed response data:", responseData)
        } catch (e) {
          console.error("Error parsing response:", e)
          // If we can't parse the response but the status was OK, consider it a success
          return {
            status: HttpStatusCode.OK,
            data: "Agent created successfully",
          }
        }

        return {
          status: HttpStatusCode.OK,
          data: responseData.agentId || "Agent created successfully",
        }
      } catch (error) {
        console.error("Fetch error:", error)
        return {
          status: HttpStatusCode.INTERNAL_SERVER_ERROR,
          error: String(error),
        }
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
  onPayment: async (
    plan: "monthly" | "hourly",
    email: string
  ): Promise<{
    status: number
    data?: boolean
    error?: string
  }> => {
    console.log("Payment", plan)

    const redirectUrl = `${window.location.origin}/dashboard/ai-agents/new-build?step=11&payment=true`
    const cancelUrl = `${window.location.origin}/dashboard/ai-agents/new-build?step=11&payment=false`
    let priceId = ""

    if (plan === "monthly") {
      priceId = "price_1QpI9kFfI2kt71w5oQnT28Gp"
    } else {
      priceId = "price_1R1IkbFfI2kt71w59K5SL7uB"
    }

    const response = await checkout(
      JSON.stringify({ email, priceId, redirectUrl, cancelUrl })
    )

    const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!

    if (!stripePk) {
      return {
        status: HttpStatusCode.BAD_REQUEST,
        error: "Stripe public key not found",
      }
    }

    const parsedResponse = JSON.parse(response) as StripeCheckoutSession

    const stripe = await loadStripe(stripePk)

    if (!stripe) {
      return {
        status: HttpStatusCode.BAD_REQUEST,
        error: "Failed to load Stripe",
      }
    }

    const res = await stripe.redirectToCheckout({
      sessionId: parsedResponse.id,
    })

    console.log("Res", res)

    if (res?.error) {
      return {
        status: HttpStatusCode.BAD_REQUEST,
        error: res.error.message,
      }
    }
    return {
      status: HttpStatusCode.OK,
      data: true,
    }
  },
  pollScrapeJob: async (
    jobId: string
  ): Promise<{
    status: number
    data?: BuildSchema | any
    error?: string
    progress?: number
    state?: string
  }> => {
    try {
      const response = await fetch(
        `http://localhost:3000/api/scrape/${jobId}`,
        {
          method: "GET",
        }
      )

      if (!response.ok) {
        const errorText = await response.text()
        return {
          status: response.status,
          error: `Failed to poll scraping job: ${errorText}`,
        }
      }

      const pollData = await response.json()

      if (pollData.data?.state === "completed") {
        try {
          const resultData = pollData.data?.result?.data
          if (!resultData || !resultData.character) {
            return {
              status: HttpStatusCode.INTERNAL_SERVER_ERROR,
              error: "Invalid response structure from scraper service",
            }
          }

          const characterData = resultData.character

          const formattedData: Partial<BuildSchema> = {
            name: characterData.name,
            bio: characterData.bio,
            system: characterData.system,
            lore: characterData.lore,
            postExamples: characterData.postExamples,
            messageExamples:
              characterData.messageExamples?.map(
                (example: { user?: string; content: string }) => ({
                  user: example.user || "community_member",
                  content: example.content,
                })
              ) || [],
            adjectives: characterData.adjectives,
            knowledge: characterData.knowledge,
            topics: characterData.topics,
            styleAll: characterData.style?.all || [],
            stylePost: characterData.style?.post || [],
            styleChat: characterData.style?.chat || [],
            websites:
              characterData.websites?.map(
                (site: { url: string }) => site.url
              ) || [],
          }

          return {
            status: HttpStatusCode.OK,
            data: formattedData,
            progress: 100,
            state: "completed",
          }
        } catch (error) {
          console.error("Error parsing poll data:", error)
          return {
            status: HttpStatusCode.INTERNAL_SERVER_ERROR,
            error: String(error),
          }
        }
      }

      // Still processing
      return {
        status: HttpStatusCode.OK,
        progress: pollData.data.progress,
        state: pollData.data.state,
      }
    } catch (error) {
      console.error("Error polling scrape job:", error)
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
}
