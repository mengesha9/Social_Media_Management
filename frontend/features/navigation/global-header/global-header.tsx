import { Suspense } from "react"
import DarkModeToggle from "../dark-mode-toggle"
import GlobalHeaderUser from "./global-header-user"

export default function GlobalHeader() {
  return (
    <header className="fixed top-4 right-4 z-50 hidden md:flex items-center gap-2">
      <div className="flex items-center gap-4 mr-5">
        <a 
          href="https://www.heysquib.com/privacy" 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-xs text-muted-foreground underline hover:text-foreground transition-colors"
        >
          Privacy
        </a>
        <a 
          href="https://www.heysquib.com/terms" 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-xs text-muted-foreground underline hover:text-foreground transition-colors"
        >
          Terms
        </a>
      </div>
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