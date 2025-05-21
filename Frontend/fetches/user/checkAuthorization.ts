"use server"

import { getUserInfo } from "./getUserInfo"

export async function checkAuthorization() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return false
  }

  if (data?.email !== "dj@heysquib.com") {
    return false
  }

  return true
}
