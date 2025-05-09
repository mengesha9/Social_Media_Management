import { Skeleton } from "@/components/ui/skeleton"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import React, { Suspense } from "react"
import MobileUserItemClient from "./mobile-user-item-client"
import { ChevronsUpDown } from "lucide-react"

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
    <div className="hover:bg-popover data-[state=open]:bg-popover flex cursor-pointer flex-row items-center justify-between rounded-md border p-2">
      <div className="flex flex-row items-center gap-2">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="flex flex-col items-start gap-1">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <ChevronsUpDown className="text-muted-foreground mr-2 h-4 w-4" />
    </div>
  )
}
