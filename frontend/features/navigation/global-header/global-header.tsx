import { Suspense } from "react"
import DarkModeToggle from "../dark-mode-toggle"
import GlobalHeaderUser from "./global-header-user"
import GlobalHeaderWrapper from "./global-header-wrapper"

export default function GlobalHeader() {
  return (
    <GlobalHeaderWrapper>
      <DarkModeToggle />
      <Suspense fallback={<GlobalHeaderUserSkeleton />}>
        <GlobalHeaderUser />
      </Suspense>
    </GlobalHeaderWrapper>
  )
}

export const GlobalHeaderUserSkeleton = () => {
  return (
    <div className="bg-muted flex h-10 w-10 animate-pulse items-center justify-center rounded-full" />
  )
}
