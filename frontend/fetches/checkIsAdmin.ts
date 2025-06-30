import "server-only"
import { getUserInfo } from "./user/getUserInfo"

export default async function checkIsAdmin() {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return false
  }
  if (data.email.endsWith("@heysquib.com") && data.emailVerified) {
    return true
  } else {
    return false
  }
}
