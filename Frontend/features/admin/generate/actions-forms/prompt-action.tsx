"use client"

import { Button } from "@/components/ui/button"
import { Form, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"
import { promptSchema } from "@/schemas/admin/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

export function PromptActionForm() {
  const form = useForm<z.infer<typeof promptSchema>>({
    resolver: zodResolver(promptSchema),
    defaultValues: {
      prompt: "",
    },
  })

  const onSubmit = (data: z.infer<typeof promptSchema>) => {
    console.log(data)
  }

  return (
    <div className="flex flex-col gap-4 rounded-sm border border-gray-200 p-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-md font-medium">Manual Customization</h3>
        <p className="text-sm text-gray-500">
          Use natural language instructions to fine-tune your agent&apos;s
          responses, knowledge, and tone
        </p>
      </div>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4 rounded-sm border border-gray-200 p-3"
        >
          <FormField
            control={form.control}
            name="prompt"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-3">
                <FormLabel>Prompt</FormLabel>
                <Textarea
                  placeholder="Enter prompt"
                  className="focus-visible:ring-0"
                  {...field}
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
