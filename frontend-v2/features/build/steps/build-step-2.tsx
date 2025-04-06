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
import {
    buildStep2Schema,
    fullAgentBuildSchema,
} from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function BuildStep2({
  handleNextStep,
  handlePreviousStep,
  formData,
}: {
  handleNextStep: (
    newFormData: Partial<z.infer<typeof fullAgentBuildSchema>>
  ) => void
  handlePreviousStep: () => void
  formData: z.infer<typeof fullAgentBuildSchema>
}) {
  const form = useForm<z.infer<typeof buildStep2Schema>>({
    resolver: zodResolver(buildStep2Schema),
    defaultValues: {
      linkedin: formData.linkedin || "",
      website: formData.website || "",
    },
  })

  const onSubmit = (data: z.infer<typeof buildStep2Schema>) => {
    console.log("Step 2 (data): ", data)
    handleNextStep({
      linkedin: data.linkedin,
      website: data.website,
    })
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <Form {...form}>
        <form
          className="flex w-full flex-col gap-4 rounded-md border p-6"
          onSubmit={form.handleSubmit(onSubmit)}
          id="build-step-2"
        >
          <h1>First build step</h1>
          <FormField
            control={form.control}
            name="linkedin"
            render={({ field }) => (
              <FormItem>
                <FormLabel>LinkedIn</FormLabel>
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
            name="website"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Website</FormLabel>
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
        </form>
      </Form>
      <div className="flex justify-between">
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          onClick={handlePreviousStep}
        >
          Previous
        </Button>
        <Button type="submit" className="w-fit" form="build-step-2">
          Next
        </Button>
      </div>
    </div>
  )
}
