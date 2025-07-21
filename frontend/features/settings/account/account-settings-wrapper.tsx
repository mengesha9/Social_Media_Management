import { getUserInfo } from "@/fetches/user/getUserInfo"
import AccountSettings from "./account-settings"

export default async function AccountSettingsWrapper() {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return <div>Error: {error || "Unknown error"}</div>
  }
  
  return <AccountSettings user={data} />
}