import { SectionCard } from "@/features/onboarding/content-steps/section-card"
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
import { Input } from "@/components/ui/input"
import { useOnboarding } from "@/context/onboarding/onboarding-provider"
import { createCharacter } from "@/mutations/agent/createCharacter"
import { socialSchema } from "@/schemas/onboarding/form-schemas"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { Check } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function AuthenticationForm() {
  const form = useForm<z.infer<typeof socialSchema>>({
    resolver: zodResolver(socialSchema),
    defaultValues: {
      username: "",
      password: "",
      email: "",
    },
  })
  const onSubmit = async (data: z.infer<typeof socialSchema>) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    // const { data: character, error } = await createCharacter(data)

    // if (error || !character) {
    //   toast({
    //     title: "Error",
    //     description: "Failed to authenticate account. Please try again.",
    //     variant: "destructive",
    //   })
    //   return
    // }
  }

  return (
    <div className="h-fit">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Social Media Integration</h3>
        <p className="text-muted-foreground text-sm">
          Connect your Twitter account to help us analyze your current social
          media presence and engagement patterns.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        <div className="mt-6 flex flex-1 flex-col gap-4">
          <SectionCard className="max-w-screen-md">
            <Form {...form}>
              <form
                id="formOne"
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-6"
              >
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <PasswordInput {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex">
                  <Button
                    type="submit"
                    form="formOne"
                    variant="primary"
                    loading={form.formState.isSubmitting}
                  >
                    Authenticate Account
                  </Button>
                </div>
              </form>
            </Form>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
