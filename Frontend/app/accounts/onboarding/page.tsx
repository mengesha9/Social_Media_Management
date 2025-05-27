/**
 * Onboarding Page Route
 *
 * This file defines the Next.js page component for the user onboarding route.
 * It serves as the entry point for newly registered users to complete their
 * account setup and initial configuration process.
 *
 * The page is structured as a server component that renders the onboarding flow
 * directly without an authentication wrapper, providing a streamlined setup experience.
 *
 * Route: /accounts/onboarding
 *
 * @author Squib Labs
 * @since 1.0.0
 */

import OnboardUser from "@/features/accounts/onboard-user"

/**
 * Onboarding Page Component
 *
 * Next.js page component that renders the user onboarding interface.
 * This component provides new users with a guided setup process to complete
 * their account configuration and get started with the application.
 */
export default function AccountsOnboardingPage() {
  return <OnboardUser />
}
