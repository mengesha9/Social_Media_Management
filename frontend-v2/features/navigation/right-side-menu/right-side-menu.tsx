import { Suspense } from "react"
import BuildAgentDropdown from "./build-agent-dropdown"
import CompleteUserProfile from "./complete-user-profile"

export default function RightSideMenu() {
  return (
    <div className="sticky top-2 flex h-[calc(100vh_-_16px)] w-75 flex-shrink-0 flex-col gap-3">
      <BuildAgentDropdown />
      {/* I think if I don't do this, it blocks the render of the entire component */}
      <Suspense fallback={<></>}>
        <CompleteUserProfile />
      </Suspense>
    </div>
  )
}
