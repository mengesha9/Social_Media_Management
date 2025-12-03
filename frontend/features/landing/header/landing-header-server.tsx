import { createClient } from "@/lib/supabase/server"
import LandingHeaderClient from "./landing-header-client"

export default async function LandingHeaderServer() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  return <LandingHeaderClient initialUser={user} />
}
