"use client"

import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { EmailFormValues, ForgotPasswordContext, emailSchema } from "@/context/accounts/forgot-password-provider";
import { useToast } from "@/hooks/use-toast";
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
  
  const { toast } = useToast();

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
      const result = await requestPasswordReset(data.email);

      console.log("result", result);
      
      if (result.success) {
        toast({
          title: "Verification Code Sent",
          description: result.message,
          variant: "default",
        });
      } else {
        toast({
          title: "Error",
          description: result.message || "An error occurred",
          variant: "destructive",
        });
      }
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
