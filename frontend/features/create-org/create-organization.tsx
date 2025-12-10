"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { createOrganization } from "@/mutations/user/createOrganization"
import { createOrganizationSchema } from "@/schemas/accounts/organization-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function CreateOrganization() {
  const form = useForm<z.infer<typeof createOrganizationSchema>>({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: {
      name: "",
    },
  })

  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleSubmit = async (values: z.infer<typeof createOrganizationSchema>) => {
    setError(null)

    const result = await createOrganization(values)

    if (!result) {
      router.push("/dashboard/overview")
      return
    }

    if (result.error) {
      setError(result.error)
    }
  }

  return (
    <div className="mx-auto mt-24 flex max-w-md flex-col gap-4">
      {error && (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            <p>{error}</p>
          </AlertDescription>
        </Alert>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Organization Name</FormLabel>
                <FormControl>
                  <Input withBackground placeholder="Enter organization name..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button loading={form.formState.isSubmitting} type="submit" className="mt-4 w-full">
            Create Organization
          </Button>
        </form>
      </Form>
    </div>
  )
}
