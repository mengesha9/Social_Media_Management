import Link from "next/link"

export default function Custom500() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 text-center">
      <h2 className="text-3xl font-bold mb-4">500 - Server Error</h2>
      <p className="mb-6">
        Sorry, something went wrong on our server. We&apos;re working on fixing
        it.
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
