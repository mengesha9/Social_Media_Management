"use client"

import { Button } from "@/components/ui/button"
import { Form, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { applySchema } from "@/schemas/admin/actions"
import { zodResolver } from "@hookform/resolvers/zod"

import { ComboBox } from "@/components/custom/combo-box"
import { useForm } from "react-hook-form"
import { z } from "zod"

const emails = [
  "john.doe@example.com",
  "sarah.smith@techcorp.com",
  "michael.brown@startup.io",
  "emma.wilson@digital.net",
  "alex.johnson@cloud.org",
  "lisa.chen@innovate.co",
  "david.miller@future.tech",
  "anna.kowalski@global.com",
  "robert.taylor@smart.dev",
  "maria.garcia@nextgen.io",
  "james.wilson@techhub.net",
  "sophia.lee@digital.co",
  "william.clark@innovate.org",
  "olivia.martinez@future.io",
  "daniel.white@cloud.tech",
  "isabella.thomas@smart.net",
  "ethan.harris@nextgen.co",
  "mia.anderson@techhub.org",
  "noah.jackson@digital.io",
  "ava.moore@innovate.tech",
]

export function ApplyActionForm() {
  const form = useForm<z.infer<typeof applySchema>>({
    resolver: zodResolver(applySchema),
    defaultValues: {
      email: "",
    },
  })

  const onSubmit = (data: z.infer<typeof applySchema>) => {
    console.log(data)
  }

  return (
    <div className="flex flex-col gap-4 rounded-sm border border-gray-200 p-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-md font-medium">User Assignment</h3>
        <p className="text-sm text-gray-500">
          Associate your configured agent with a specific user by selecting
          their email address
        </p>
      </div>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3 rounded-sm border border-gray-200 p-3"
        >
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-3">
                <FormLabel>Email</FormLabel>
                <ComboBox
                  options={emails}
                  onValueChange={field.onChange}
                  value={field.value}
                />
              </FormItem>
            )}
          />
          <Button type="submit" className="mt-2 w-fit" size="sm">
            Apply
          </Button>
        </form>
      </Form>
    </div>
  )
}
