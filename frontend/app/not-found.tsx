import { Button } from "@/components/ui/button"
import { ArrowLeft, Search } from "lucide-react"
import Link from "next/link"

export default function NotFound() {
  return (
    <div className="bg-background relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-4">
      {/* Background effect */}
      <div className="from-muted/20 via-background to-muted/20 absolute inset-0 bg-gradient-to-br" />
      <div className="from-primary/5 absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] via-transparent to-transparent" />

      <div className="relative w-full max-w-4xl space-y-6 text-center">
        <div className="space-y-4">
          <h1 className="from-primary to-primary/60 bg-gradient-to-r bg-clip-text text-7xl font-bold text-transparent">
            404
          </h1>
          <h2 className="text-3xl font-bold">Page Not Found</h2>
          <p className="text-muted-foreground mx-auto max-w-md">
            The page you're looking for has wandered off into the digital void. Let's get you back
            on track.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link href="/">
            <Button size="lg" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button size="lg" variant="outline" className="gap-2">
              <Search className="h-4 w-4" />
              Go to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
