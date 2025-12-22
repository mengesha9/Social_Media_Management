import { createClient } from "@/lib/supabase/server"
import { validateAgencyInvite } from "@/mutations/agency/validateAgencyInvite"
import { redirect } from "next/navigation"
import InviteAcceptanceClient from "./invite-acceptance-client"

export default async function InviteAcceptancePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: invite, error: inviteError } = await validateAgencyInvite(token)

  if (inviteError || !invite) {
    redirect(`/invite/${token}/error?reason=${encodeURIComponent(inviteError || "Invalid invite")}`)
  }

  return <InviteAcceptanceClient invite={invite} user={user} token={token} />
}
