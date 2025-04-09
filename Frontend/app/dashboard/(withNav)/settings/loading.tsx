import { Skeleton } from "@/components/ui/skeleton"
import React from "react"

export default function loading() {
  return (
    <div className="flex flex-col">
      <h1 className="my-5 flex items-center gap-2 text-2xl font-medium">
        Settings
      </h1>
      <div className="flex gap-3">
        <div className="flex flex-grow flex-col gap-3">
          <div className="flex flex-col gap-4">
            <Skeleton className="h-10 w-92.5" />
            <div className="mt-4 flex flex-col gap-1">
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-5 w-46" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
