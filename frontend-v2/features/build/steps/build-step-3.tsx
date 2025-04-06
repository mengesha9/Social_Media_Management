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
    buildStep3Schema,
    fullAgentBuildSchema,
} from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function BuildStep3({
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
  const form = useForm<z.infer<typeof buildStep3Schema>>({
    resolver: zodResolver(buildStep3Schema),
    defaultValues: {
      name: formData.name || "",
      bio: formData.bio || [],
      adjectives: formData.adjectives || [],
      postExamples: formData.postExamples || [],
      messageExamples: Array.isArray(formData.messageExamples) ? formData.messageExamples : [],
    },
  })

  const onSubmit = (data: z.infer<typeof buildStep3Schema>) => {
    console.log("Step 3 (data): ", data)
    handleNextStep({
      name: data.name,
      bio: data.bio,
      adjectives: data.adjectives,
      postExamples: data.postExamples,
      messageExamples: data.messageExamples,
    })
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <Form {...form}>
        <form
          className="flex w-full flex-col gap-4 rounded-md border p-6"
          onSubmit={form.handleSubmit(onSubmit)}
          id="build-step-3"
        >
          <h1>First build step</h1>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="bio"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Bio</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="adjectives"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Adjectives</FormLabel>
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
                        Add Adjective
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
            name="postExamples"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Post Examples</FormLabel>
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
                        Add Post Example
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
            name="messageExamples"
            render={({ field }) => {
              console.log("field: ", field.value)

              return (
                <FormItem>
                  <FormLabel>Message Examples</FormLabel>
                  <FormControl>
                    <div className="flex flex-col gap-3">
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => {
                          const newExamples = Array.isArray(field.value) ? [...field.value] : [];
                          newExamples.push({ user: "", content: { text: "" } })
                          field.onChange(newExamples)
                        }}
                      >
                        Add Message Example
                      </Button>
                      {Array.isArray(field.value) && field.value.map((example, index) => (
                        <div key={index} className="flex flex-col gap-2">
                          <div className="flex flex-col gap-2">
                            <span>User</span>
                            <Input 
                              value={example.user || ""}
                              onChange={(e) => {
                                const newExamples = [...field.value];
                                newExamples[index] = {
                                  ...newExamples[index],
                                  user: e.target.value
                                };
                                field.onChange(newExamples);
                              }}
                            />
                          </div>
                          <div className="flex flex-col gap-2">
                            <span>Content</span>
                            <Input 
                              value={example.content?.text || ""}
                              onChange={(e) => {
                                const newExamples = [...field.value];
                                newExamples[index] = {
                                  ...newExamples[index],
                                  content: { text: e.target.value }
                                };
                                field.onChange(newExamples);
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )
            }}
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
        <Button type="submit" className="w-fit" form="build-step-3">
          Next
        </Button>
      </div>
    </div>
  )
}
