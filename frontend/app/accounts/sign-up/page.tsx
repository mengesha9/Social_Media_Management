/**
 * Sign Up Page Route
 *
 * This file defines the Next.js page component for the user registration/sign-up route.
 * It serves as the entry point for new users to create accounts in the application.
 *
 * The page is structured as a server component that renders the sign-up form within
 * an authentication wrapper, providing consistent styling and layout for auth-related pages.
 *
 * Route: /accounts/sign-up
 *
 * @author Squib Labs
 * @since 1.0.0
 */

import AuthPageWrapper from "@/features/accounts/auth-page-wrapper"
import SignUpPage from "@/features/accounts/sign-up-page"

/**
 * Sign Up Page Component
 *
 * Next.js page component that renders the user registration interface.
 * This component combines the SignUpPage feature component with the AuthPageWrapper
 * to provide a complete sign-up experience with consistent authentication page styling.
 */
export default function AccountsSignUpPage() {
  return (
    <AuthPageWrapper currentRoute="sign-up">
      <SignUpPage />
    </AuthPageWrapper>
  )
}
