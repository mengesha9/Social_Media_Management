"use client"

import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { useState } from "react"
import { toast } from "sonner"
import saveRedditConfig from "@/mutations/onboarding/saveRedditConfig"

// UI form schema (raw input)
const formSchema = z.object({
  targetSubreddits: z.string(),
  engagementLevel: z.enum(["low", "medium", "high"]),
  avoidNSFW: z.boolean(),
})

// Payload schema (transformed for backend)
const payloadSchema = z.object({
  targetSubreddits: z.array(z.string()).min(1, "At least one subreddit"),
  engagementLevel: z.enum(["low", "medium", "high"]),
  avoidNSFW: z.boolean().default(true),
})

export default function RedditConfig({ agentId }: { agentId: string }) {
  const [saving, setSaving] = useState(false)
  // Use input type for form values; transform on submit
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      targetSubreddits: "technology, programming",
      engagementLevel: "medium",
      avoidNSFW: true,
    },
  })

  const onSubmit = async (rawValues: z.infer<typeof formSchema>) => {
    const values = payloadSchema.parse({
      ...rawValues,
      targetSubreddits: rawValues.targetSubreddits
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    })
    setSaving(true)
    const { error } = await saveRedditConfig(agentId, values)
    setSaving(false)
    if (error) {
      toast.error(error)
    } else {
      toast.success("Reddit configuration saved")
    }
  }

  return (
    <Form {...form}>
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
        <div>
          <h3 className="text-base font-medium">Reddit Configuration</h3>
          <p className="text-sm text-muted-foreground">Choose subreddits and engagement level</p>
        </div>
        <Separator />
        <FormField
          control={form.control}
          name="targetSubreddits"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Target subreddits (comma-separated)</FormLabel>
              <FormControl>
                <Input placeholder="AskReddit, technology, programming" value={field.value} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="engagementLevel"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Engagement level</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="avoidNSFW"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Avoid NSFW</FormLabel>
                <FormControl>
                  <div className="h-9 flex items-center">
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Button type="submit" loading={saving}>Save</Button>
      </form>
    </Form>
  )
}


