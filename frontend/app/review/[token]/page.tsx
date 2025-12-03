import { fetchReviewLinkByToken } from "@/lib/review/express-client"
import { ReviewClient } from "./ReviewClient"

type ReviewLinkResponse = {
  success: boolean
  reviewLink?: any
  error?: string
  status?: string
}

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params

  if (!token) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center justify-center px-4 text-center">
        <div className="grid gap-3">
          <h1 className="text-foreground text-2xl font-semibold">Missing review token</h1>
          <p className="text-muted-foreground text-sm">
            The review link appears to be incomplete. Please use the link provided in the email from
            the team.
          </p>
        </div>
      </main>
    )
  }

  const response = await fetchReviewLinkByToken(token)
  const body = response.body as ReviewLinkResponse | null

  if (!response.ok || !body || !body.success || !body.reviewLink) {
    const message =
      body?.status === "expired"
        ? "This review link has expired. Reach out to your account manager for a fresh link."
        : body?.status === "revoked"
          ? "This review link is no longer active. Please contact the team for an updated link."
          : (body?.error ?? "We couldn’t load the requested review.")

    return (
      <main className="mx-auto flex min-h-screen w-full max-w-3xl items-center justify-center px-4 text-center">
        <div className="grid gap-3">
          <h1 className="text-foreground text-2xl font-semibold">Unable to open review</h1>
          <p className="text-muted-foreground text-sm">{message}</p>
        </div>
      </main>
    )
  }

  return (
    <main className="bg-background min-h-screen">
      <ReviewClient token={token} initialReviewLink={body.reviewLink} />
    </main>
  )
}
