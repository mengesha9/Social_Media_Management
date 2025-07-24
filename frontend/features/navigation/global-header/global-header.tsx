import { Suspense } from "react"
import DarkModeToggle from "../dark-mode-toggle"
import GlobalHeaderUser from "./global-header-user"

export default function GlobalHeader() {
  return (
    <header className="fixed top-4 right-4 z-50 hidden lg:flex items-center gap-2">
      <DarkModeToggle />
      <Suspense fallback={<GlobalHeaderUserSkeleton />}>
        <GlobalHeaderUser />
      </Suspense>
    </header>
  )
}

export const GlobalHeaderUserSkeleton = () => {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted animate-pulse" />
  )
}