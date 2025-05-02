"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { PasswordCheckItem } from "@/components/custom/password-check-item"
import { PasswordInput } from "@/components/custom/password-input"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Separator } from "@/components/ui/separator"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase/client"
import { securitySchema, SecuritySchemaType } from "@/schemas/settings/settings-page-schemas"


export default function SecuritySettings() {
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();


  const [signInError, setSignInError] = useState<string | null>(null);

  const form = useForm<SecuritySchemaType>({
    resolver: zodResolver(securitySchema),
    defaultValues: {
      currentPassword: "",
      password: "",
      confirmPassword: "",
    },
  });

  const newPassword = form.watch("password")
  const checks = {
    longEnough: newPassword.length >= 8,
    hasCapital: /[A-Z]/.test(newPassword),
    hasSpecial: /[^A-Za-z0-9]/.test(newPassword),
    hasNumber: /[0-9]/.test(newPassword),
  };

  const onSubmit = async (values: SecuritySchemaType) => {
    setSignInError(null);
  
    try {

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
  
      if (userError || !user?.email) {
        setSignInError("Unable to retrieve your account information.");
        return;
      }
  

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: values.currentPassword,
      });
  
      if (signInErr) {
        setSignInError("Incorrect current password.");
        return;
      }
  

      const { error: updateError } = await supabase.auth.updateUser({
        password: values.password,
      });
  
      if (updateError) {
        toast({
          title: "Error updating password",
          description: updateError.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Password updated",
          description: "Your password has been successfully updated.",
          variant: "default",
        });
        form.reset();
        router.push("/dashboard/overview");
      }
    } catch (unexpected) {
      toast({
        title: "Unexpected error",
        description: (unexpected as Error).message,
        variant: "destructive",
      });
    }
  };
  

  return (
    <div className="mt-6 flex flex-col gap-4">
      <h2 className="text-xl font-medium">Security</h2>
      <p className="text-sm text-muted-foreground">
        Enter your current password, then choose a new one.
      </p>
      <Separator />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {/* Current password */}
          <FormField
            control={form.control}
            name="currentPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Current password</FormLabel>
                <FormControl>
                  <PasswordInput {...field} placeholder="Enter current password" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {signInError && (
            <p className="text-sm text-destructive mt-1">{signInError}</p>
          )}

          <Separator />

          {/* New password */}
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl>
                  <PasswordInput 
                  {...field} 
                  placeholder="Set a new password"
                   />
                </FormControl>
                <FormMessage />
                <div className="mt-2 flex flex-col gap-1">
                  <PasswordCheckItem
                   label="Must be at least 8 characters" 
                   condition={checks.longEnough} 
                   />
                  <PasswordCheckItem 
                   label="Must contain at least one capital letter" 
                   condition={checks.hasCapital} 
                   />
                  <PasswordCheckItem 
                   label="Must contain at least one special character" 
                   condition={checks.hasSpecial} 
                   />
                  <PasswordCheckItem 
                   label="Must contain at least one number"
                    condition={checks.hasNumber} 
                    />
                </div>
              </FormItem>
            )}
          />
          <Separator />
          {/* Confirm new password */}
          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm new password</FormLabel>
                <FormControl>
                  <PasswordInput 
                   {...field} 
                  placeholder="Re-enter new password" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Separator />
          <div className="flex gap-2">
            <Button
              variant="outline"
                type="button"
                disabled={
                  form.formState.isSubmitting || !form.formState.isDirty
                }
              onClick={() => {
                setSignInError(null);
                form.reset();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!form.formState.isDirty}>
              Save changes
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
