"use server"

import { AGENT_API_VERIFY_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { socialSchema } from "@/schemas/onboarding/form-schemas"
import { charactersTable, db, eq } from "@squib/db"
import { z } from "zod"

type Character = typeof charactersTable.$inferSelect

export async function createCharacter(values: z.infer<typeof socialSchema>) {
  const result = socialSchema.safeParse(values)

  if (!result.success) {
    return { data: null, error: result.error.message }
  }

  const { data: user, error } = await getUserInfo()
  const { data } = result
  if (error || !user) {
    console.error("Error fetching user:", error)
    return { data: null, error: "Failed to fetch user" }
  }

  const res = await fetchWithAuthServer(AGENT_API_VERIFY_URL, {
    method: "POST",
    body: JSON.stringify({
      username: data.username,
      email: data.email,
      password: data.password,
    }),
  })

  if (!res.ok) {
    console.error("Error verifying account:", res.statusText)
    return { data: null, error: "Failed to verify account" }
  }

  const verifyData = await res.json()

  if (verifyData.code !== 0) {
    return { data: null, error: verifyData.code }
  }

  try {
    const existingCharacter = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.userId, user.id),
    })

    if (existingCharacter) {
      await db
        .update(charactersTable)
        .set({
          credentials: {
            twitter: {
              username: data.username,
              email: data.email,
              password: data.password,
            },
          },
        })
        .where(eq(charactersTable.id, existingCharacter.id))
    } else {
      await db.insert(charactersTable).values({
        userId: user?.id,
        name: "",
        username: "",
        websites: "",
        credentials: {
          twitter: {
            username: data.username,
            email: data.email,
            password: data.password,
          },
        },
        system: "",
        bio: [],
        lore: [],
        adjectives: [],
        knowledge: [],
        postExamples: [],
        topics: [],
        messageExamples: [],
        style: {
          all: [],
          chat: [],
          post: [],
        },
      })
    }

    return { data: true, error: null }
  } catch (error) {
    console.error("Error creating character:", error)
    return { data: null, error: "Failed to create character" }
  }
}
