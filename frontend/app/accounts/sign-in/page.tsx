/**
 * Sign In Page Route
 *
 * This file defines the Next.js page component for the user authentication/sign-in route.
 * It serves as the entry point for existing users to log into their accounts in the application.
 *
 * The page is structured as a server component that renders the sign-in form within
 * an authentication wrapper, providing consistent styling and layout for auth-related pages.
 *
 * Route: /accounts/sign-in
 *
 * @author Squib Labs
 * @since 1.0.0
 */

import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import SignInPage from "@/features/accounts/sign-in-page"

/**
 * Sign In Page Component
 *
 * Next.js page component that renders the user authentication interface.
 * This component combines the SignInPage feature component with the AuthPageWrapper
 * to provide a complete sign-in experience with consistent authentication page styling.
 */
export default function AccountsSignInPage() {
  return (
    <AuthPageWrapper currentRoute="sign-in">
      <SignInPage />
    </AuthPageWrapper>
  )
}
