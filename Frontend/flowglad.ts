import { createClient } from "@/lib/supabase/server" // or wherever you store your supabase server client constructor.
import { FlowgladServer } from "@flowglad/nextjs/server"

export const flowgladServer = new FlowgladServer({
  supabaseAuth: {
    client: createClient,
  },
  apiKey: process.env.FLOWGLAD_SECRET_KEY || "build-placeholder-key",
})
