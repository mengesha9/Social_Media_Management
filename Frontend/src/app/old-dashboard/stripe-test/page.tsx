import { getUserInfo } from "@/lib/database/user/getUserInfo"
import Client from "./client"
import { redirect } from "next/navigation"

export default async function page() {
  const user = await getUserInfo()
  if (!user) {
    redirect("/accounts/login")
  }
  return (
    <div className="flex flex-col gap-4 mt-24 px-12">
      <h1 className="text-3xl font-semibold">Stripe test page</h1>
      <Client user={user} />
    </div>
  )
}
