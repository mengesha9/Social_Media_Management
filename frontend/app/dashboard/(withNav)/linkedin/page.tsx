import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import LinkedinClient from "./linkedin-client"

export default async function LinkedinPage() {
  const user = await getUserInfo()
  if (user.error || !user.data) {
    return notFound()
  }

  if (
    user.data.email === "dclerici77@gmail.com" ||
    user.data.email === "dominic@heysquib.com"
  ) {
    return <LinkedinClient />
  }
  return notFound()
}
