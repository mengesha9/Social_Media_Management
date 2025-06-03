/**
 * Forgot Password Page Route
 *
 * This file defines the Next.js page component for the password reset route.
 * It serves as the entry point for users who have forgotten their password
 * and need to initiate the password recovery process.
 *
 * The page is structured as a server component that renders the password reset form within
 * an authentication wrapper, providing consistent styling and layout for auth-related pages.
 *
 * Route: /accounts/forgot-password
 *
 * @author Squib Labs
 * @since 1.0.0
 */

import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import ForgotPasswordPage from "@/features/accounts/forgot-password-page"

/**
 * Forgot Password Page Component
 *
 * Next.js page component that renders the password reset interface.
 * This component combines the ForgotPasswordPage feature component with the AuthPageWrapper
 * to provide users with a secure way to initiate password recovery for their accounts.
 */
export default async function Page() {
  return (
    <AuthPageWrapper currentRoute={"forgot-password"}>
      <ForgotPasswordPage />
    </AuthPageWrapper>
  )
}
