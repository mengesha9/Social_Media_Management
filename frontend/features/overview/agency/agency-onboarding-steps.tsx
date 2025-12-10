import { UserInfo } from "@/types/user"

interface AgencyOnboardingStepsProps {
  user: UserInfo<{ withOrganization: true }>
}

export default function AgencyOnboardingSteps({ user }: AgencyOnboardingStepsProps) {
  return <div>agency-onboarding-steps</div>
}
