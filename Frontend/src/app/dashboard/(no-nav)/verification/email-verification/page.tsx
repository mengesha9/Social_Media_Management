import { LayoutPageContent } from "@/components/new-dashboard/layouts/layout-page"
import EmailValidationMessage from "@/components/new-dashboard/validation/email-validation-message"
import { validateEmailVerification } from "@/new-src/new-actions/auth"

export default async function EmailVerificationPage({
  searchParams,
}: {
  searchParams: Promise<{ token: string }>
}) {
  const { token } = await searchParams

  if (!token) {
    return (
      <>
        <div className="col-span-1" />
        <LayoutPageContent className="col-span-10 lg:col-span-10 mt-8 flex flex-col gap-12">
          <EmailValidationMessage
            title="Invalid token"
            message="Please check your email for a valid token"
          />
        </LayoutPageContent>
        <div className="col-span-1" />
      </>
    )
  }

  let messageContent = {
    title: "",
    message: "",
  }

  // Validate the token
  const isTokenValid = await validateEmailVerification(token)

  // Check if the token is expired
  if (isTokenValid.isExpired) {
    // If the token is expired, set the token expired to true
    messageContent = {
      title: "Token expired",
      message: "Please check your email for a valid token",
    }
  } else if (isTokenValid.success) {
    // If the token is valid, set token valid to true
    messageContent = {
      title: "Email verification successful",
      message:
        "Your email has been successfully verified. Thank you for confirming your account.",
    }
  } else {
    // If the token is invalid, set the token invalid to true
    messageContent = {
      title: "Invalid token",
      message: "Please check your email for a valid token",
    }
  }

  return (
    <>
      <div className="col-span-1" />
      <LayoutPageContent className="col-span-10 lg:col-span-10 mt-8 flex flex-col gap-12">
        <EmailValidationMessage
          title={messageContent.title}
          message={messageContent.message}
        />
      </LayoutPageContent>
      <div className="col-span-1" />
    </>
  )
}
