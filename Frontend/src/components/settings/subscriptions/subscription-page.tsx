import SectionLayout from "@/components/layout/section-layout"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { redirect } from "next/navigation"
import { SubscriptionAlert } from "./subscription-alert"
import { FreeSubscriptionView } from "./free-subscription-view"
import { MonthlySubscriptionView } from "./monthly/monthly-subscription-view"
import { HourlySubscriptionView } from "./hourly-subscription-view"

const SubscriptionPage = async ({
  success,
  addition,
}: {
  success?: "true" | "false"
  addition?: "hourly" | "free" | "monthly" | "agent" | "removeAgent"
}) => {
  const user = await getUserInfo()

  if (!user) {
    redirect("/login")
  }

  return (
    <SectionLayout flexDirection="column" gap="md">
      <SubscriptionAlert success={success} addition={addition} />
      {user.plan === "free" && <FreeSubscriptionView user={user} />}
      {user.plan === "hourly" && <HourlySubscriptionView user={user} />}
      {user.plan === "monthly" && <MonthlySubscriptionView user={user} />}
    </SectionLayout>
  )
}

export default SubscriptionPage
