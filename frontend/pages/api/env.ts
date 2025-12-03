import { NextApiRequest, NextApiResponse } from "next"

// List of allowed environment variables that can be accessed through this API
const ALLOWED_ENV_VARS = [
  "TOGETHER_API_KEY",
  "SENDGRID_API_KEY",
  "STRIPE_SK",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SLACK_WEBHOOK_URL",
  "ENCRYPTION_KEY",
]

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Only allow POST requests
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" })
  }

  try {
    const { key } = req.body

    // Check if the key is allowed
    if (!key || !ALLOWED_ENV_VARS.includes(key)) {
      return res.status(403).json({ error: "Access to this environment variable is not allowed" })
    }

    const value = process.env[key]
    if (!value) {
      return res.status(404).json({ error: "Environment variable not found" })
    }

    // Return the environment variable value
    return res.status(200).json({ value })
  } catch (error) {
    console.error("Error accessing environment variable:", error)
    return res.status(500).json({ error: "Internal server error" })
  }
}
