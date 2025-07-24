import { Suspense } from "react"
import DarkModeToggle from "../dark-mode-toggle"
import GlobalHeaderUser from "./global-header-user"
import GlobalHeaderWrapper from "./global-header-wrapper"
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
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted animate-pulse" />
  )
}