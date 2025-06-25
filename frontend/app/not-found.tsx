import { Button } from "@/components/ui/button"
import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="space-y-6 text-center">
        <h1 className="text-muted-foreground font-display text-6xl font-bold">
          404
        </h1>
        <h2 className="font-display text-4xl font-bold">Page Not Found</h2>
        <p className="text-muted-foreground max-w-md">
          Sorry, we couldn&apos;t find the page you&apos;re looking for. It
          might have been moved, deleted, or doesn&apos;t exist.
        </p>
        <div className="flex justify-center gap-4">
          <Link href="/">
            <Button hoverArrow>Go to home page</Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
