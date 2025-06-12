import { db, processTable, usersTable } from "@squib/db"
import { eq } from "drizzle-orm"
import { Router } from "express"
import { verifyTwitterCredentials } from "../utils/twitterLoginAuthentication"
import z from "zod"
import { encryptPassword } from "../utils/encryptPassword"

const router = Router()

router.get("/get/:id", async (req, res) => {
  const { id } = req.params

  if (!id) {
    return res.status(400).json({ error: "Missing required fields" })
  }
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, id),
      with: {
        agents: true,
      },
    })
    if (!user) {
      console.log("User not found. Object: ", user)
      return res.status(404).json({ error: "User not found" })
    }
    res.json(user)
  } catch (error) {
    console.error("Error getting user:", error)
    res.status(500).json({ error: "Failed to get user" })
  }
})

const socialSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  email: z.string().email(),
})

// Method 1: Using secure middleware (recommended)
router.post("/verify", async (req: any, res) => {
  try {
    // Get raw form data
    const { username, email, password, userId } = req.body

    const parsed = socialSchema.safeParse({
      username,
      email,
      password,
    })

    if (!parsed.success) {
      return res.status(400).json({
        error: "Missing required fields",
        message: "Username, email, and password are required",
      })
    }

    if (!userId) {
      return res.status(400).json({
        error: "Missing required fields",
        message: "User ID is required",
      })
    }

    const [user, verified] = await Promise.all([
      db.query.usersTable.findFirst({
        where: eq(usersTable.id, userId),
        with: {
          onboardingProcess: true,
        },
      }),
      verifyTwitterCredentials(username, password, email),
    ])
    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    if (verified.code === 0) {
      const { data: encryptedPassword, error: encryptError } =
        await encryptPassword(parsed.data.password)
      if (encryptError || !encryptedPassword) {
        console.error("Error encrypting password", encryptError)
        return res.status(500).json({ error: "Error encrypting password" })
      }
      try {
        if (!!user.onboardingProcess) {
          await db
            .update(processTable)
            .set({
              credentials: {
                twitterUsername: parsed.data.username,
                twitterEmail: parsed.data.email,
                twitterPassword: encryptedPassword,
              },
            })
            .where(eq(processTable.userId, user.id))
          return res.json(verified)
        } else {
          await db.insert(processTable).values({
            userId: user.id,
            step: 1,
            credentials: {
              twitterUsername: parsed.data.username,
              twitterEmail: parsed.data.email,
              twitterPassword: encryptedPassword,
            },
          })
          return res.json(verified)
        }
      } catch (error) {
        console.error("Error updating onboarding credentials", error)
        return { error: "Error updating onboarding credentials" }
      }
    } else {
      return res.json(verified)
    }
  } catch (error) {
    console.error("Error verifying Twitter credentials:", error)
    res.status(500).json({
      error: "Twitter verification failed",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

export default router
