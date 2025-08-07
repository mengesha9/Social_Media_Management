// This script creates the user-media bucket in Supabase Storage
// Run this script to ensure the bucket exists before using the upload feature

import { createClient } from "@supabase/supabase-js"
import * as dotenv from "dotenv"
import { resolve } from "path"

// Load environment variables from .env and .env.local
dotenv.config({ path: resolve(__dirname, "../../.env") })
dotenv.config({ path: resolve(__dirname, "../../.env.local") })

async function createUserMediaBucket() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceRole = process.env.SUPABASE_SERVICE_ROLE

  if (!supabaseUrl || !supabaseServiceRole) {
    console.error("Missing required environment variables:")
    if (!supabaseUrl) console.error("- NEXT_PUBLIC_SUPABASE_URL")
    if (!supabaseServiceRole) console.error("- SUPABASE_SERVICE_ROLE")
    process.exit(1)
  }

  const supabase = createClient(supabaseUrl, supabaseServiceRole, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  try {
    // Check if bucket already exists
    const { data: buckets, error: listError } = await supabase.storage.listBuckets()
    
    if (listError) {
      console.error("Error listing buckets:", listError)
      process.exit(1)
    }

    const bucketExists = buckets?.some(bucket => bucket.name === "user-media")
    
    if (bucketExists) {
      console.log("✅ Bucket 'user-media' already exists")
      return
    }

    // Create the bucket
    const { data, error } = await supabase.storage.createBucket("user-media", {
      public: false,
      fileSizeLimit: 5 * 1024 * 1024, // 5MB limit per file
      allowedMimeTypes: ["image/png", "image/jpeg", "image/gif", "image/webp", "video/mp4", "video/quicktime"]
    })

    if (error) {
      console.error("Error creating bucket:", error)
      process.exit(1)
    }

    console.log("✅ Successfully created 'user-media' bucket")
    console.log("Bucket details:", data)
  } catch (error) {
    console.error("Unexpected error:", error)
    process.exit(1)
  }
}

// Run the script
createUserMediaBucket()
  .then(() => {
    console.log("✅ Script completed successfully")
    process.exit(0)
  })
  .catch((error) => {
    console.error("❌ Script failed:", error)
    process.exit(1)
  })