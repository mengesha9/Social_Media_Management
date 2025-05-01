import { Button } from "@/components/ui/button"
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form"
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSeparator,
    InputOTPSlot,
} from "@/components/ui/input-otp"
import {
    ForgotPasswordContext,
    VerificationFormValues,
    verificationSchema,
} from "@/context/accounts/forgot-password-provider"
import { zodResolver } from "@hookform/resolvers/zod"
import { useContext } from "react"
import { useForm } from "react-hook-form"

export default function VerificationMode() {
  const {
    email,
    isLoading,
    error,
    setError,
    verifyPasswordResetCode,
    setEmailSent,
  } = useContext(ForgotPasswordContext)!

  // Manage form state locally using React Hook Form
  const form = useForm<VerificationFormValues>({
    resolver: zodResolver(verificationSchema),
    defaultValues: {
      email: email || "",
      token: "",
    },
  })

  const onSubmit = async (data: VerificationFormValues) => {
    if (setError) setError(null)
    if (verifyPasswordResetCode) {
      await verifyPasswordResetCode(data.token, data.email)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="token"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel>Verification Code</FormLabel>
              <FormControl>
                <InputOTP
                  maxLength={6}
                  value={field.value}
                  onChange={field.onChange}
                  containerClassName="gap-2 justify-center"
                  disabled={isLoading}
                >
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSeparator />
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {error && (
          <div className="text-destructive text-sm font-medium">{error}</div>
        )}

        <Button
          type="submit"
          className="w-full mt-4"
          variant="primary"
          loading={isLoading}
          disabled={isLoading || !form.formState.isValid}
        >
          Verify Code
        </Button>

        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => setEmailSent(false)}
        >
          Go Back
        </Button>
      </form>
    </Form>
  )
}
