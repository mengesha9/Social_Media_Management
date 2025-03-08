import AuthLayout from "@/components/layout/auth-layout"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Register from "@/features/auth/components/agents/register"
import Link from "next/link"

export default function page() {
  return (
    <AuthLayout isSignIn={false}>
      <div className="flex flex-col items-center mt-24 w-full sm:max-w-[320px] mx-auto gap-4">
        <div className="flex flex-col items-center gap-2">
          <h3 className="text-2xl font-semibold">Create an account</h3>
          <p className="text-base text-gray-500">
            Start building your agents today
          </p>
        </div>
        <Tabs defaultValue="sign-up" className="w-full flex flex-col gap-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="sign-up" asChild>
              <Link href="/accounts/sign-up" prefetch={true}>
                Sign up
              </Link>
            </TabsTrigger>
            <TabsTrigger value="log-in" asChild>
              <Link href="/accounts/sign-in">Log in</Link>
            </TabsTrigger>
          </TabsList>
          <Register />
        </Tabs>
      </div>
    </AuthLayout>
  )
}
