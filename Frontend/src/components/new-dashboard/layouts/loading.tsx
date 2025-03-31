import { Loader2 } from "lucide-react"

export function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center h-full w-full min-h-[50vh]">
      <Loader2 className="h-12 w-12 animate-spin text-primary" />
    </div>
  )
}

export function SectionLoading() {
  return (
    <div className="flex h-[200px] w-full items-center justify-center rounded-lg border bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  )
} 