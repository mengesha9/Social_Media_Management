"use client"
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
import { Switch } from "@/components/ui/switch"
import {
  buildStep1Schema,
  fullAgentBuildSchema,
} from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function BuildStep1({
  handleNextStep,
  formData,
}: {
  handleNextStep: (
    newFormData: Partial<z.infer<typeof fullAgentBuildSchema>>
  ) => void
  formData: z.infer<typeof fullAgentBuildSchema>
}) {
  const form = useForm<z.infer<typeof buildStep1Schema>>({
    resolver: zodResolver(buildStep1Schema),
    defaultValues: {
      username: formData.username || "",
      email: formData.email || "",
      password: formData.password || "",
      shouldScrape: formData.shouldScrape || false,
    },
  })

  const onSubmit = (data: z.infer<typeof buildStep1Schema>) => {
    console.log("Step 1 (data): ", data)
    handleNextStep({
      username: data.username,
      email: data.email,
      password: data.password,
      shouldScrape: data.shouldScrape,
    })
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <Form {...form}>
        <form
          className="flex w-full flex-col gap-4 rounded-md border p-6"
          onSubmit={form.handleSubmit(onSubmit)}
          id="build-step-1"
        >
          <h1>First build step</h1>
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Username</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value}
                    onChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="shouldScrape"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Should Scrape</FormLabel>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
      <div className="flex justify-end">
        <Button type="submit" className="w-fit" form="build-step-1">
          Next
        </Button>
      </div>
    </div>
  )
}
