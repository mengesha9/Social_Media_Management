import AuthLayout from "@/components/layout/auth-layout"
import ForgotPasswordForm from "@/features/auth/components/agents/forgot-password-form"

export default function page() {
  return (
    <AuthLayout isSignIn={true}>
      <div className="flex flex-col items-center mt-12 w-[320px] mx-auto gap-4">
        <div className="flex flex-col items-center gap-2">
          <h3 className="text-2xl font-semibold">Forgot your password?</h3>
          <p className="text-base text-gray-500 text-center">
            
            Enter your email and we will send you a link to reset your
            password
          </p>
        </div>

        {/* <AuthWrapper /> */}
        <ForgotPasswordForm />
      </div>
    </AuthLayout>
  )
}
