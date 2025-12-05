import logger from "@squib/logger"
import type { TRPCContext } from "@squib/trpc"
import { createClient } from "@supabase/supabase-js"
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE!

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE must be set")
}

/**
 * Creates tRPC context from Express request
 * Validates Supabase JWT and extracts user information
 */
export async function createContext({
  req,
  res,
}: CreateExpressContextOptions): Promise<TRPCContext> {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      userId: undefined,
      email: undefined,
      isAdmin: undefined,
    }
  }

  try {
    const token = authHeader.substring(7)
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Verify the JWT token
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token)

    if (error || !user) {
      logger.warn("Invalid JWT token", { error: error?.message })
      return {
        userId: undefined,
        email: undefined,
        isAdmin: undefined,
      }
    }

    // Check if user is admin (based on @heysquib.com email)
    const isAdmin = user.email?.endsWith("@heysquib.com") ?? false

    return {
      userId: user.id,
      email: user.email,
      isAdmin,
    }
  } catch (error) {
    logger.error("Error validating JWT token", { error })
    return {
      userId: undefined,
      email: undefined,
      isAdmin: undefined,
    }
  }
}
