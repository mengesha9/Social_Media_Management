import { getUserInfo } from "@/fetches/user/getUserInfo"
import JoinAgencyClient from "./join-agency-client"

export default async function JoinAgencyPage() {
  const { data: user, error } = await getUserInfo({
    withOrganization: true,
    withJoinRequests: true,
  })

  // If there's an error or no user, show error state
  if (error || !user) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="bg-card text-card-foreground flex max-w-md flex-col gap-4 rounded-xl border p-6 shadow-sm">
          <h1 className="text-2xl font-bold">Unable to Load</h1>
          <p className="text-muted-foreground text-sm">
            There was an error loading your information. Please try again or return to the
            subscription page.
          </p>
        </div>
      </div>
    )
  }

  // If user already has an agency, show message instead of redirecting
  // (Redirecting might be causing the home page redirect issue)
  if (user.agencyId) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="bg-card text-card-foreground flex max-w-md flex-col gap-4 rounded-xl border p-6 shadow-sm">
          <h1 className="text-2xl font-bold">Already in an Agency</h1>
          <p className="text-muted-foreground text-sm">
            You are already a member of an agency. You don&apos;t need to join another one.
          </p>
        </div>
      </div>
    )
  }

  // If user has pending join requests, show pending message
  if (user.joinRequests && user.joinRequests.length > 0) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="bg-card text-card-foreground flex max-w-md flex-col gap-4 rounded-xl border p-6 shadow-sm">
          <h1 className="text-2xl font-bold">Join Request Pending</h1>
          <p className="text-muted-foreground text-sm">
            You have already requested to join{" "}
            <span className="font-semibold">{user.joinRequests[0].agency.name}</span>. Please wait
            for approval.
          </p>
        </div>
      </div>
    )
  }

  // Show the join form
  return (
    <div className="flex flex-grow flex-col">
      <JoinAgencyClient />
    </div>
  )
}
