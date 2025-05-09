import { Skeleton } from "@/components/ui/skeleton"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import React, { Suspense } from "react"
import MobileUserItemClient from "./mobile-user-item-client"

export default async function MobileUserItem() {
  return (
    <Suspense fallback={<MobileUserItemSkeleton />}>
      <MobileUserItemFetch />
    </Suspense>
  )
}

const MobileUserItemFetch = async () => {
  const { data, error } = await getUserInfo()

  if (error || !data) {
    return <MobileUserItemSkeleton />
  }

  return <MobileUserItemClient user={data} />
}

export const MobileUserItemSkeleton = () => {
  return (
    <div className="flex flex-row items-center gap-2">
      <Skeleton className="h-10 w-10 rounded-full" />
    </div>
  )
}
