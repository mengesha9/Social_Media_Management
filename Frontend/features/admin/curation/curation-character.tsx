"use client"

import InputCollection from "@/components/custom/input-collection"
import InputContent from "@/components/custom/input-content"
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
import { zodResolver } from "@hookform/resolvers/zod"
import { charactersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { useForm } from "react-hook-form"
import { z } from "zod"

const messageExampleSchema = z.object({
  user: z.string(),
  content: z.object({
    text: z.string(),
  }),
})

const characterAttributeSchema = z.object({
  name: z.string().min(1, "Name is required"),
  username: z.string().min(1, "Username is required"),
  websites: z.string(),
  bio: z.array(z.string()),
  lore: z.array(z.string()),
  adjectives: z.array(z.string()),
  knowledge: z.array(z.string()),
  postExamples: z.array(z.string()),
  topics: z.array(z.string()),
  messageExamples: z.array(z.array(messageExampleSchema)),
  style: z.object({
    all: z.array(z.string()),
    chat: z.array(z.string()),
    post: z.array(z.string()),
  }),
})

type CharacterFormData = z.infer<typeof characterAttributeSchema>

export default function CurationCharacter({
  character,
}: {
  character: InferSelectModel<typeof charactersTable>
}) {
  const form = useForm<CharacterFormData>({
    resolver: zodResolver(characterAttributeSchema),
    defaultValues: {
      name: character.name,
      username: character.username,
      websites: character.websites,
      bio: character.bio,
      lore: character.lore,
      adjectives: character.adjectives,
      knowledge: character.knowledge,
      postExamples: character.postExamples,
      topics: character.topics,
      messageExamples: character.messageExamples,
      style: character.style,
    },
  })

  const handleSubmit = (data: CharacterFormData) => {
    console.log(data)
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        className="flex flex-col gap-4"
      >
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
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Username</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="websites"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Websites</FormLabel>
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
                <InputCollection
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add a bio"
                  buttonText="Add"
                />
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
                <InputCollection
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add a lore"
                  buttonText="Add"
                />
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
                <InputCollection
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add an adjective"
                  buttonText="Add"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="knowledge"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Knowledge</FormLabel>
              <FormControl>
                <InputCollection
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add a knowledge"
                  buttonText="Add"
                />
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
                <InputCollection
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add a post example"
                  buttonText="Add"
                />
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
                <InputCollection
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add a topic"
                  buttonText="Add"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="messageExamples"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Message Examples</FormLabel>
              <FormControl>
                <InputContent
                  value={field.value[0] || []}
                  onChange={(newValue) => {
                    const newExamples = [...field.value]
                    newExamples[0] = newValue
                    field.onChange(newExamples)
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="style.all"
          render={({ field }) => (
            <FormItem>
              <FormLabel>General Style</FormLabel>
              <FormControl>
                <InputCollection
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add a general style"
                  buttonText="Add"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="style.chat"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Chat Style</FormLabel>
              <FormControl>
                <InputCollection
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add a chat style"
                  buttonText="Add"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="style.post"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Post Style</FormLabel>
              <FormControl>
                <InputCollection
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Add a post style"
                  buttonText="Add"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Save</Button>
      </form>
    </Form>
  )
}
