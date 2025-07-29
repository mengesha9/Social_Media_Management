import UnsubscribePage from "@/features/unsubscribe/unsubscribe-page"
import { Suspense } from "react"

export default function Page() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <Suspense fallback={<UnsubscribeLoadingState />}>
        <UnsubscribePage />
      </Suspense>
    </div>
  )
}

function UnsubscribeLoadingState() {
  return (
    <div className="w-full max-w-md px-4">
      <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-xl">
        <div className="animate-pulse">
          <div className="h-8 bg-zinc-800 rounded w-3/4 mb-4"></div>
          <div className="h-4 bg-zinc-800 rounded w-full mb-2"></div>
          <div className="h-4 bg-zinc-800 rounded w-5/6"></div>
        </div>
      </div>
    </div>
  )
}