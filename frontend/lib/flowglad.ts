import { createFlowgladServer } from "@squib/flowglad"
import { createClient } from "@/lib/supabase/server"

async function getRequestingCustomer() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return {
    email: user?.email ?? "",
    name: user?.user_metadata?.full_name || user?.user_metadata?.name || "User",
    externalId: user?.id ?? "",
  }
}
export const flowgladServer = createFlowgladServer(createClient, getRequestingCustomer)
