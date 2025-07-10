export default function validateEnvs() {
  if (!process.env.LINKEDIN_CLIENT_ID) {
    throw new Error("LINKEDIN_CLIENT_ID is not set")
  }

  if (!process.env.LINKEDIN_CLIENT_SECRET) {
    throw new Error("LINKEDIN_CLIENT_SECRET is not set")
  }

  if (!process.env.ENCRYPTION_KEY) {
    throw new Error("ENCRYPTION_KEY is not set")
  }

  if (!process.env.TOGETHER_API_KEY) {
    throw new Error("TOGETHER_API_KEY is not set")
  }

  if (!process.env.SUPABASE_URL) {
    throw new Error("SUPABASE_URL is not set")
  }

  if (!process.env.SUPABASE_SERVICE_ROLE) {
    throw new Error("SUPABASE_SERVICE_ROLE is not set")
  }

  if (!process.env.BRIGHTDATA_CUSTOMER_ID) {
    throw new Error("BRIGHTDATA_CUSTOMER_ID is not set")
  }
}
