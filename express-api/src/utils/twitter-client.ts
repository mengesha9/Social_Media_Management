import { Rettiwt } from "rettiwt-api"
import { db, userCookiesTable } from "@squib/db"
import { eq } from "drizzle-orm"
import { supabaseAuthAdminRole } from "drizzle-orm/supabase"



/**
 * Get a Twitter client instance, optionally using a specific user's credentials
 * @param userId Optional user ID to use specific Twitter credentials
 */
export async function getTwitterClient(userId?: string): Promise<Rettiwt> {

    if (userId != null) {
        try {
            const userCookies = await db.select().from(userCookiesTable).where(eq(userCookiesTable.userId, userId))
            const twitterCookie = userCookies[0].twitterCookie
            
            // Only create a user-specific client if we have credentials
            if (twitterCookie) {
                return new Rettiwt({ apiKey: twitterCookie })
            }
        } catch (error) {
            console.error("Error getting user credentials:", error)
        }
    }
    
    // Default fallback
    return new Rettiwt()
} 