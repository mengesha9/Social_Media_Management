import { getUserInfo } from "@/fetches/user/getUserInfo"
import JoinOrgClient from "./join-org-client"

// TODO: CLEAN ALL THIS UP and make it pretty
export default async function JoinOrganizationPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>
}) {
  const { code } = await searchParams
  if (!code) {
    return <JoinOrgClient />
  }
  const { data: user } = await getUserInfo({ withOrganization: true, withJoinRequests: true })
  if (user && !user?.emailVerified) {
    return <p>Please verify your email to join an organization</p>
  }
  if (user && user.joinRequests.length > 0) {
    return (
      <p>
        You have already requested to join{" "}
        <span className="font-bold">{user.joinRequests[0].agency.name}</span>
        TODO: be able to cancel this
      </p>
    )
  }
  if (user?.organization) {
    return <p>You are already a member of an organization</p>
  }
  // TODO: Flow for user to create account and then auto join organization
  // TODO: prob use parallel routes or whatever for that
  if (!user) {
    return <p>TODO: Create this sign up flow</p>
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">Join Organization</h1>
        <p className="text-muted-foreground text-sm">You will request to join an organization</p>

        <JoinOrgClient code={code} />
      </div>
    </div>
  )
}
