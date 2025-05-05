import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import PendingAccess from "@/features/accounts/pending-access"

export default function PendingAccessPage() {
  return (
    <AuthPageWrapper currentRoute={"pending-access"}>
      <PendingAccess />
    </AuthPageWrapper>
  )
}
