/**
 * Update Password Page Route
 *
 * This file defines the Next.js page component for the password update route.
 * It serves as the entry point for users to change their existing password,
 * typically accessed from account settings or after a password reset flow.
 *
 * The page is structured as a server component that renders the password update form within
 * an authentication wrapper, providing consistent styling and layout for auth-related pages.
 *
 * Route: /accounts/update-password
 *
 * @author Squib Labs
 * @since 1.0.0
 */

import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import UpdatePassword from "@/features/accounts/update-password"
import type { Metadata } from "next"

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
}

/**
 * Update Password Page Component
 *
 * Next.js page component that renders the password update interface.
 * This component combines the UpdatePassword feature component with the AuthPageWrapper
 * to provide users with a secure way to change their current password.
 */
export default function UpdatePasswordPage() {
  return (
    <AuthPageWrapper currentRoute={"update-password"}>
      <UpdatePassword />
    </AuthPageWrapper>
  )
}
