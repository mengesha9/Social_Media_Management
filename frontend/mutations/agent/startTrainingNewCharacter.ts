"use server"

import { CREATE_NEW_CHARACTER_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { researchFullSchema } from "@/schemas/onboarding/research-schemas"
import { agentsTable, BusinessFile, db, eq, onboardingTable, ProgressData } from "@squib/db"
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
        (onboarding) => onboarding.agentId === agentId && onboarding.generationStatus === "running",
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
    if (parsed.data.mainTwitterAccount || parsed.data.otherTwitterAccounts.length > 0) {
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
    if (parsed.data.linkedinUrl) {
      initialProgressObject.push({
        label: "Gather LinkedIn data",
        name: "linkedinScrape",
        data: [{ label: parsed.data.linkedinUrl, name: parsed.data.linkedinUrl, progress: 0 }],
      })
    }
    initialProgressObject.push({
      label: "Create Initial Persona",
      name: "generateCharacter",
      data: [
        {
          label: "Create Persona",
          name: "generateCharacter",
          progress: 0,
        },
        {
          label: "Validate Persona Integrity",
          name: "ensurePersona",
          progress: 0,
        },
        {
          label: "Clean Up",
          name: "removeRedundancies",
          progress: 0,
        },
      ],
    })
    // this will just progress based on the iteration of the loop, so it slowly goes up
    if (parsed.data.mainTwitterAccount && returnedAgent.client === "twitter") {
      initialProgressObject.push({
        label: "Train Persona",
        name: "refinementLoop",
        data: [
          {
            label: "Create Simulation Environment",
            name: "firstIteration",
            progress: 0,
          },
          {
            label: "Validate Environment",
            name: "secondIteration",
            progress: 0,
          },
          {
            label: "Create Actions",
            name: "thirdIteration",
            progress: 0,
          },
          {
            label: "Evaluate Actions",
            name: "fourthIteration",
            progress: 0,
          },
          {
            label: "Refine Persona",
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

    const [returnedOnboarding] = await db
      .insert(onboardingTable)
      .values({
        agentId: returnedAgent.id,
        platform: returnedAgent.client,
        userId: user.id,
        generationStatus: "running",
        generationStepData: initialProgressObject,
        generationStartedAt: new Date(),
        ...parsed.data,
        personalOrBrand: parsed.data.personalOrBrand as "personal" | "brand",
        overallGoals: parsed.data.overallGoals as (
          | "brand awareness"
          | "sales"
          | "funnel"
          | "account growth"
        )[],
        referenceFiles: parsed.data.referenceFiles as BusinessFile[],
      })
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
    console.error(error)
    return { data: null, error: "Failed to start training new character" }
  }
}
