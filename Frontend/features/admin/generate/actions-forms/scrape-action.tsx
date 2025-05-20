"use client"

import { Button } from "@/components/ui/button"
import { Form, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { scrapeSchema } from "@/schemas/admin/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

export function ScrapeActionForm() {
  const form = useForm<z.infer<typeof scrapeSchema>>({
    resolver: zodResolver(scrapeSchema),
    defaultValues: {
      username: "",
      password: "",
      email: "",
    },
  })

  const onSubmit = (data: z.infer<typeof scrapeSchema>) => {
    console.log(data)
  }

  return (
    <div className="flex flex-col gap-4 rounded-sm border border-gray-200 p-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-md font-medium">Automated Data Collection</h3>
        <p className="text-sm text-gray-500">
          Connect to Twitter and extract your profile data automatically to
          quickly build your agent&apos;s foundation
        </p>
      </div>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4 rounded-sm border border-gray-200 p-3"
        >
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => {
              return (
                <FormItem className="flex flex-col gap-3">
                  <FormLabel>Username</FormLabel>
                  <Input
                    placeholder="Enter username"
                    className="focus-visible:ring-0"
                    {...field}
                  />
                </FormItem>
              )
            }}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => {
              return (
                <FormItem className="flex flex-col gap-3">
                  <FormLabel>Password</FormLabel>
                  <Input
                    placeholder="Enter password"
                    className="focus-visible:ring-0"
                    {...field}
                  />
                </FormItem>
              )
            }}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => {
              return (
                <FormItem className="flex flex-col gap-3">
                  <FormLabel>Email</FormLabel>
                  <Input
                    placeholder="Enter email"
                    className="focus-visible:ring-0"
                    {...field}
                  />
                </FormItem>
              )
            }}
          />
          <Button type="submit" className="mt-2 w-fit" size="sm">
            Scrape
          </Button>
        </form>
      </Form>
    </div>
  )
}
