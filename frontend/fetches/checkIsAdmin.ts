import "server-only"
import { getUserInfo } from "./user/getUserInfo"

export default async function checkIsAdmin() {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return false
    }
    if (data.email.endsWith("@heysquib.com") && data.isAdmin) {
      return true
    } else {
      return false
    }
  } catch (error) {
    return false
  }
}
