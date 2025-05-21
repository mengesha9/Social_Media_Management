"use client"

import { Button } from "@/components/ui/button"
import { Form, FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"
import { ScrapingResult, useGenerate } from "@/context/admin/generate-provider"
import { promptSchema } from "@/schemas/admin/actions"
import { generatePrompt } from "@/utils/admin/prompts/generatePrompt"
import { callPrompt } from "@/utils/build/prompts/callPrompt"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

export function PromptActionForm() {
  const { scrapingResults } = useGenerate()

  const form = useForm<z.infer<typeof promptSchema>>({
    resolver: zodResolver(promptSchema),
    defaultValues: {
      prompt: "",
    },
  })

  const onSubmit = async (data: z.infer<typeof promptSchema>) => {
    if (!scrapingResults || scrapingResults.length === 0) return

    try {
      // Generate the manual prompt using the user's input and scraping results
      const prompt = generatePrompt.customize(scrapingResults[0], data.prompt)
      const response = await callPrompt<ScrapingResult>(prompt)

      console.log("Current scraping results:", scrapingResults)
      console.log("Updated scraping results:", response)
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "An error occurred while generating the prompt",
      })
    }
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
