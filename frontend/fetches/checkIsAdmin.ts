import "server-only"
import { getUserInfo } from "./user/getUserInfo"

export default async function checkIsAdmin() {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return false
  }
  if (data.email.endsWith("@heysquib.com") && data.supabaseMetadata.we_verified_email) {
    return true
  } else {
    return false
  }
}
