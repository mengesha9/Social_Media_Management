import { Rettiwt } from "rettiwt-api"
import { db } from "@squib/db"
import { eq } from "drizzle-orm"

/**
 * Get a Twitter client instance, optionally using a specific user's credentials
 * @param userId Optional user ID to use specific Twitter credentials
 * @returns A Twitter client instance
 */
export async function getTwitterClient(
  userId?: string,
  tempCookie?: string
): Promise<Rettiwt> {
  console.log("getTwitterClient called with userId:", userId)

  if (tempCookie) {
    console.log("Using temporary cookie")
    return new Rettiwt({ apiKey: tempCookie })
  }

  if (userId) {
    try {
      console.log("Querying userCookiesTable for userId:", userId)
      // const userCookies = await db
      //   .select()
      //   .from(userCookiesTable)
      //   .where(eq(userCookiesTable.userId, userId))
      // console.log("Query result:", JSON.stringify(userCookies))

      const userCookies = {
        twitterCookie: "twitterCookie",
      }

      // Make sure we found cookies and there's at least one record
      if (userCookies) {
        const twitterCookie = userCookies.twitterCookie as string
        console.log(
          "Found Twitter cookie:",
          twitterCookie ? "Yes (length: " + twitterCookie.length + ")" : "No"
        )

        // Only create a user-specific client if we have credentials
        if (twitterCookie) {
          console.log("Creating Rettiwt instance with user-specific cookie")
          return new Rettiwt({ apiKey: twitterCookie })
        } else {
          console.log("Twitter cookie is null or empty, using default client")
        }
      } else {
        console.log("No records found in userCookiesTable for userId:", userId)
      }
    } catch (error) {
      console.error("Error getting user credentials:", error)
    }
  } else {
    console.log("No userId provided, using default client")
  }

  // Default fallback - no API key
  console.log("Creating default Rettiwt instance (no apiKey)")
  return new Rettiwt()
}
