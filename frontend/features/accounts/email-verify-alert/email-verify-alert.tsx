import EmailAlert from "./email-alert"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { Suspense } from "react"

export default function EmailVerifyAlert() {
  return (
    <Suspense fallback={<></>}>
      <EmailVerifyAlertInner />
    </Suspense>
  )
}

async function EmailVerifyAlertInner() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return null
  }

  if (data.emailVerified) {
    return null
  }

  return <EmailAlert user={data} />
}
