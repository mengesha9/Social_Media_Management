import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 text-center">
      <h2 className="text-3xl font-bold mb-4">404 - Page Not Found</h2>
      <p className="mb-6">
        We couldn&apos;t find the page you were looking for.
      </p>
      <Link
        href="/"
        className="px-4 py-2 rounded bg-primary text-white hover:bg-primary/90"
      >
        Return Home
      </Link>
    </div>
  )
}
