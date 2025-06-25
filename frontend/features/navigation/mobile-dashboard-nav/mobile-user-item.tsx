import { getUserInfo } from "@/fetches/user/getUserInfo"
import React, { Suspense } from "react"
import MobileUserItemClient from "./mobile-user-item-client"

export default async function MobileUserItem() {
  return (
    <Suspense fallback={<></>}>
      <MobileUserItemFetch />
    </Suspense>
  )
}

const MobileUserItemFetch = async () => {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return <></>
  }

  return <MobileUserItemClient user={data} />
}
