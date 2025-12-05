import { getUserInfo } from "@/fetches/user/getUserInfo"
import GlobalHeaderUserClient from "./global-header-user-client"

export default async function GlobalHeaderUser() {
  try {
    const { data, error } = await getUserInfo()

    if (error || !data) {
      return null
    }

    return <GlobalHeaderUserClient user={data} />
  } catch {
    return null
  }
}
