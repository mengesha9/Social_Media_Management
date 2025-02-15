import EmailAlert from "@/components/interface/alert/email-alert"
import SectionLayout from "@/components/layout/section-layout"
import { createClient } from "@/lib/utils/supabase/server"

export default async function EmailVerifyAlert() {
  const supabase = await createClient()
  const user = await supabase.auth.getUser()
  if (!user.data.user) {
    return null
  }

  if (user.data.user.user_metadata.email_verified) {
    return (
      <SectionLayout>
        <EmailAlert userId={user.data.user.id} />
      </SectionLayout>
    )
  }

  return null
}
