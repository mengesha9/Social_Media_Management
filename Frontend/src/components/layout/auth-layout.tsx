import AuthNavigation from "../navigation/auth-navigation"

const AuthLayout = ({
  children,
  isSignIn,
}: {
  children: React.ReactNode
  isSignIn?: boolean
}) => {
  return (
    <div className="flex flex-col min-h-screen max-w-screen-xl mx-auto py-6 px-4 relative">
      <AuthNavigation isSignIn={isSignIn} />
      {children}
      <div className="absolute top-0 left-0 auth-gradient-grid h-screen w-screen" />
    </div>
  )
}

export default AuthLayout
