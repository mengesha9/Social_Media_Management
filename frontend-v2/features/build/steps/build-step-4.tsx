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
    buildStep4Schema,
    fullAgentBuildSchema,
} from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function BuildStep4({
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
  const form = useForm<z.infer<typeof buildStep4Schema>>({
    resolver: zodResolver(buildStep4Schema),
    defaultValues: {
      knowledge: formData.knowledge || [],
      lore: formData.lore || [],
      topics: formData.topics || [],
      generalStyle: formData.generalStyle || [],
      chatStyle: formData.chatStyle || [],
      postStyle: formData.postStyle || [],
    },
  })

  const onSubmit = (data: z.infer<typeof buildStep4Schema>) => {
    console.log("Step 4 (data): ", data)
    handleNextStep({
      knowledge: data.knowledge,
      lore: data.lore,
      topics: data.topics,
      generalStyle: data.generalStyle,
    })
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <Form {...form}>
        <form
          className="flex w-full flex-col gap-4 rounded-md border p-6"
          onSubmit={form.handleSubmit(onSubmit)}
          id="build-step-4"
        >
          <h1>First build step</h1>
          <FormField
            control={form.control}
            name="knowledge"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Knowledge</FormLabel>
                <FormControl>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          const newExamples = [...field.value]
                          newExamples.push("")
                          field.onChange(newExamples)
                        }}
                        type="button"
                      >
                        Add Knowledge
                      </Button>
                      {field.value.map((example, index) => (
                        <Input
                          key={index}
                          value={example}
                          onChange={(e) => {
                            const newExamples = [...field.value]
                            newExamples[index] = e.target.value
                            field.onChange(newExamples)
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lore"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Lore</FormLabel>
                <FormControl>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          const newExamples = [...field.value]
                          newExamples.push("")
                          field.onChange(newExamples)
                        }}
                        type="button"
                      >
                        Add Lore
                      </Button>
                      {field.value.map((example, index) => (
                        <Input
                          key={index}
                          value={example}
                          onChange={(e) => {
                            const newExamples = [...field.value]
                            newExamples[index] = e.target.value
                            field.onChange(newExamples)
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="topics"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Topics</FormLabel>
                <FormControl>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          const newExamples = [...field.value]
                          newExamples.push("")
                          field.onChange(newExamples)
                        }}
                        type="button"
                      >
                        Add Topic
                      </Button>
                      {field.value.map((example, index) => (
                        <Input
                          key={index}
                          value={example}
                          onChange={(e) => {
                            const newExamples = [...field.value]
                            newExamples[index] = e.target.value
                            field.onChange(newExamples)
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="generalStyle"
            render={({ field }) => (
              <FormItem>
                <FormLabel>General Style</FormLabel>
                <FormControl>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          const newExamples = [...field.value]
                          newExamples.push("")
                          field.onChange(newExamples)
                        }}
                        type="button"
                      >
                        Add General Style
                      </Button>
                      {field.value.map((example, index) => (
                        <Input
                          key={index}
                          value={example}
                          onChange={(e) => {
                            const newExamples = [...field.value]
                            newExamples[index] = e.target.value
                            field.onChange(newExamples)
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="chatStyle"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Chat Style</FormLabel>
                <FormControl>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          const newExamples = [...field.value]
                          newExamples.push("")
                          field.onChange(newExamples)
                        }}
                        type="button"
                      >
                        Add Chat Style
                      </Button>
                      {field.value.map((example, index) => (
                        <Input
                          key={index}
                          value={example}
                          onChange={(e) => {
                            const newExamples = [...field.value]
                            newExamples[index] = e.target.value
                            field.onChange(newExamples)
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="postStyle"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Post Style</FormLabel>
                <FormControl>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          const newExamples = [...field.value]
                          newExamples.push("")
                          field.onChange(newExamples)
                        }}
                        type="button"
                      >
                        Add Post Style
                      </Button>
                      {field.value.map((example, index) => (
                        <Input
                          key={index}
                          value={example}
                          onChange={(e) => {
                            const newExamples = [...field.value]
                            newExamples[index] = e.target.value
                            field.onChange(newExamples)
                          }}
                        />
                      ))}
                    </div>
                  </div>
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
        <Button type="submit" className="w-fit" form="build-step-4">
          Next
        </Button>
      </div>
    </div>
  )
}
