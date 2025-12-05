import UnsubscribePage from "@/features/unsubscribe/unsubscribe-page"
import { Suspense } from "react"

export default function Page() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-black">
      <Suspense fallback={<UnsubscribeLoadingState />}>
        <UnsubscribePage />
      </Suspense>
    </div>
  )
}

function UnsubscribeLoadingState() {
  return (
    <div className="w-full max-w-md px-4">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8">
        <div className="animate-pulse">
          <div className="mb-4 h-8 w-3/4 rounded bg-zinc-800"></div>
          <div className="mb-2 h-4 w-full rounded bg-zinc-800"></div>
          <div className="h-4 w-5/6 rounded bg-zinc-800"></div>
        </div>
      </div>
    </div>
  )
}
