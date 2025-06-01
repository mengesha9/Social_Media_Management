"use server"

import { getUserInfo } from "./getUserInfo"

export async function checkAuthorization() {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return false
  }

  if (
    data?.email !== "dj@heysquib.com" &&
    data?.email !== "dclerici77@gmail.com" &&
    data?.email !== "skriloff.a@gmail.com"
  ) {
    return false
  }

  return true
}
