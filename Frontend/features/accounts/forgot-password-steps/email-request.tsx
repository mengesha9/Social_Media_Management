import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { EmailFormValues, ForgotPasswordContext, emailSchema } from "@/context/accounts/forgot-password-provider";
import { zodResolver } from "@hookform/resolvers/zod";
import { useContext } from "react";
import { useForm } from "react-hook-form";

export default function EmailRequest() {
  const {
    email,
    isLoading,
    error,
    setError,
    requestPasswordReset
  } = useContext(ForgotPasswordContext)!;

  // Manage form state locally using React Hook Form
  const form = useForm<EmailFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      email: email || "",
    },
  });

  const onSubmit = async (data: EmailFormValues) => {
    if (setError) setError(null);
    if (requestPasswordReset) {
      await requestPasswordReset(data.email);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="Enter your email"
                  withBackground
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        {error && <div className="text-destructive text-sm font-medium">{error}</div>}
        
        <Button
          type="submit"
          className="w-full mt-4"
          variant="primary"
          loading={isLoading}
          disabled={isLoading || !form.formState.isValid}
        >
          Send Verification Code
        </Button>
      </form>
    </Form>
  );
}
