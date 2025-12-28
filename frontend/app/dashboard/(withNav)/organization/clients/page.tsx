import PageHeader from "@/components/interface/page-header"
import ClientsInvitesTables from "@/features/agency/clients-invites-tables"
import getUserBuckets from "@/fetches/user/getUserBuckets"

export default async function page() {
  const { data: buckets, error, isOrgAdmin } = await getUserBuckets()

  if (error) {
    return (
      <div className="flex flex-col">
        <PageHeader>Clients</PageHeader>
        <div className="bg-card rounded-lg border p-4">
          <p className="text-muted-foreground">Error loading clients. Please try again later.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      <PageHeader>Clients</PageHeader>
      <div className="mt-6">
        <ClientsInvitesTables canManageInvites={isOrgAdmin} />
      </div>
    </div>
  )
}
