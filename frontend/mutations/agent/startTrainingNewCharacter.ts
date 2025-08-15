"use server"

import { CREATE_NEW_CHARACTER_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { researchFullSchema } from "@/schemas/onboarding/research-schemas"
import { agentsTable, BusinessFile, db, eq, onboardingTable, ProgressData, InferSelectModel } from "@squib/db"
import logger from "@squib/logger"
import { z } from "zod"

export async function startTrainingNewCharacter(
  formData: z.infer<typeof researchFullSchema>,
  agentId: string,
) {
  try {
    const parsed = researchFullSchema.safeParse(formData)
    if (!parsed.success) {
      return { data: null, error: parsed.error.message }
    }
    const { data: user, error: userError } = await getUserInfo({
      withOnboarding: true,
    })
    if (userError || !user) {
      return { data: null, error: "User not found" }
    }
    if (
      user.onboarding.length > 0 &&
      user.onboarding.some(
        (onboarding: InferSelectModel<typeof onboardingTable>) => onboarding.agentId === agentId && onboarding.generationStatus === "running"
      )
    ) {
      return { data: null, error: "You already have a character being trained" }
    }

    const [returnedAgent] = await db
      .update(agentsTable)
      .set({
        name: `${parsed.data.name}`,
      })
      .where(eq(agentsTable.id, agentId))
      .returning()

    const initialProgressObject: ProgressData = []
    if (returnedAgent.client === "twitter" && (parsed.data.mainTwitterAccount || parsed.data.otherTwitterAccounts?.length > 0)) {
      initialProgressObject.push({
        label: "Gather X data",
        name: "twitterScrape",
        data: [
          {
            label: parsed.data.mainTwitterAccount,
            name: parsed.data.mainTwitterAccount,
            progress: 0,
          },
          ...parsed.data.otherTwitterAccounts.map((account) => ({
            label: account,
            name: account,
            progress: 0,
          })),
        ],
      })
    }
    if (returnedAgent.client === "linkedin" && parsed.data.linkedinUrl) {
      initialProgressObject.push({
        label: "Gather LinkedIn data",
        name: "linkedinScrape",
        data: [{ label: parsed.data.linkedinUrl, name: parsed.data.linkedinUrl, progress: 0 }],
      })
    }
    // For Reddit, we can add Reddit-specific data gathering if needed
    if (returnedAgent.client === "reddit") {
      // No external scraping for Reddit initially
    }
    initialProgressObject.push({
      label: "Create initial persona",
      name: "generateCharacter",
      data: [
        {
          label: "Create persona",
          name: "generateCharacter",
          progress: 0,
        },
        {
          label: "Validate persona integrity",
          name: "ensurePersona",
          progress: 0,
        },
        {
          label: "Clean up",
          name: "removeRedundancies",
          progress: 0,
        },
      ],
    })
    // this will just progress based on the iteration of the loop, so it slowly goes up
    if (parsed.data.mainTwitterAccount && returnedAgent.client === "twitter") {
      initialProgressObject.push({
        label: "Train persona",
        name: "refinementLoop",
        data: [
          {
            label: "Create simulation environment",
            name: "firstIteration",
            progress: 0,
          },
          {
            label: "Validate environment",
            name: "secondIteration",
            progress: 0,
          },
          {
            label: "Create actions",
            name: "thirdIteration",
            progress: 0,
          },
          {
            label: "Evaluate actions",
            name: "fourthIteration",
            progress: 0,
          },
          {
            label: "Refine persona",
            name: "fifthIteration",
            progress: 0,
          },
          {
            label: "Validate Persona",
            name: "sixthIteration",
            progress: 0,
          },
          {
            label: "Clean Up",
            name: "seventhIteration",
            progress: 0,
          },
        ],
      })
    }

    initialProgressObject.push({
      label: "Create Example Posts",
      name: "createExamplePosts",
      data: [
        {
          label: "Create Example Posts",
          name: "createExamplePosts",
          progress: 0,
        },
      ],
    })

    // Handle platform-specific fields
    let onboardingData: any = {
      agentId: returnedAgent.id,
      platform: returnedAgent.client,
      userId: user.id,
      generationStatus: "running",
      generationStepData: initialProgressObject,
      generationStartedAt: new Date(),
      personalOrBrand: parsed.data.personalOrBrand as "personal" | "brand",
      referenceFiles: parsed.data.referenceFiles as BusinessFile[],
    }

    // For Reddit, we need to handle fields differently since the onboarding table
    // expects Twitter/LinkedIn specific fields
    if (returnedAgent.client === "reddit") {
      onboardingData = {
        ...onboardingData,
        name: parsed.data.name,
        shortDescription: parsed.data.shortDescription,
        background: parsed.data.background,
        industry: parsed.data.industry,
        overallGoals: parsed.data.overallGoals as (
          | "brand awareness"
          | "sales"
          | "funnel"
          | "account growth"
        )[],
        audienceTarget: parsed.data.audienceTarget,
        accountGrowthGoals: parsed.data.accountGrowthGoals,
        brandAwarenessFeatures: parsed.data.brandAwarenessFeatures,
        additionalGoals: parsed.data.additionalGoals,
        phrases: parsed.data.phrases,
        humorScale: parsed.data.humorScale,
        sarcasmScale: parsed.data.sarcasmScale,
        imaginationScale: parsed.data.imaginationScale,
        optimismScale: parsed.data.optimismScale,
        empathyScale: parsed.data.empathyScale,
        humilityScale: parsed.data.humilityScale,
        languageFormalityScale: parsed.data.languageFormalityScale,
        languageConcisionScale: parsed.data.languageConcisionScale,
        typicalPostLength: parsed.data.typicalPostLength,
        typicalReplyLength: parsed.data.typicalReplyLength,
        additionalVoiceInfo: parsed.data.additionalVoiceInfo,
        websites: parsed.data.websites,
        additionalReferencesInfo: parsed.data.additionalReferencesInfo,
      }
    } else {
      // For Twitter/LinkedIn, use the existing spread
      onboardingData = {
        ...onboardingData,
        ...parsed.data,
        overallGoals: parsed.data.overallGoals as (
          | "brand awareness"
          | "sales"
          | "funnel"
          | "account growth"
        )[],
      }
    }

    const [returnedOnboarding] = await db
      .insert(onboardingTable)
      .values(onboardingData)
      .returning({
        id: onboardingTable.id,
      })

    // now we are going to kick off the refinement job
    const createCharacterResponse = await fetchWithAuthServer(CREATE_NEW_CHARACTER_URL, {
      method: "POST",
      body: JSON.stringify({
        onboardingId: returnedOnboarding.id,
      }),
    })

    if (!createCharacterResponse.ok) {
      const error = await createCharacterResponse.json()
      return { data: null, error: error.error }
    }

    return { data: true, error: null }
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    
    logger.error("Failed to start training new character", {
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      agentId: agentId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
      context: "startTrainingNewCharacter"
    })
    
    return { data: null, error: "Failed to start training new character" }
  }
}
